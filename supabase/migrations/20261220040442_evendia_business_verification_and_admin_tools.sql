-- Tenant business verification and MFA-gated platform oversight.
-- Supporting evidence is held in a dedicated private Storage bucket.
-- No public registration, email delivery, or Auth user provisioning is enabled here.

create table public.workspace_business_verifications (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  business_legal_name text not null check (char_length(btrim(business_legal_name)) between 2 and 180),
  business_display_name text not null check (char_length(btrim(business_display_name)) between 2 and 120),
  entity_type text not null check (entity_type in ('sole_proprietorship','partnership','corporation','cooperative','other')),
  registration_authority text not null check (registration_authority in ('DTI','SEC','CDA','BIR','LGU','OTHER')),
  registration_number text not null check (char_length(btrim(registration_number)) between 2 and 100),
  business_address text not null check (char_length(btrim(business_address)) between 5 and 300),
  status text not null default 'draft'
    check (status in ('draft','pending','needs_information','verified','rejected')),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewer_note text check (reviewer_note is null or char_length(reviewer_note) <= 1200),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  constraint workspace_business_verification_review_state check (
    (status in ('draft','pending','needs_information','rejected') and (reviewed_at is null or reviewed_by is not null))
    or (status = 'verified' and reviewed_at is not null and reviewed_by is not null)
  )
);
create index workspace_business_verifications_status_submitted_idx
  on public.workspace_business_verifications(status, submitted_at desc);
create index workspace_business_verifications_reviewed_by_idx
  on public.workspace_business_verifications(reviewed_by);

create table public.workspace_business_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspace_business_verifications(workspace_id) on delete cascade,
  object_path text not null unique,
  original_file_name text not null check (char_length(original_file_name) between 1 and 180),
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png')),
  file_size bigint not null check (file_size between 1 and 10485760),
  document_type text not null check (document_type in ('business_registration','tax_registration','local_permit','supporting_document')),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  uploaded_at timestamptz not null default now(),
  constraint workspace_business_documents_path_check check (
    object_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}[.](pdf|png|jpg)$'
  )
);
create index workspace_business_documents_workspace_uploaded_idx
  on public.workspace_business_documents(workspace_id, uploaded_at desc);
create index workspace_business_documents_uploaded_by_idx
  on public.workspace_business_documents(uploaded_by);

create table public.workspace_business_verification_audit (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspace_business_verifications(workspace_id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action in (
    'profile_saved','document_uploaded','document_removed','submitted',
    'verified','needs_information','rejected'
  )),
  from_status text,
  to_status text,
  note text check (note is null or char_length(note) <= 1200),
  created_at timestamptz not null default now()
);
create index workspace_business_verification_audit_workspace_created_idx
  on public.workspace_business_verification_audit(workspace_id, created_at desc);
create index workspace_business_verification_audit_actor_idx
  on public.workspace_business_verification_audit(actor_user_id);

alter table public.workspace_business_verifications enable row level security;
alter table public.workspace_business_documents enable row level security;
alter table public.workspace_business_verification_audit enable row level security;
revoke all on public.workspace_business_verifications from public, anon, authenticated;
revoke all on public.workspace_business_documents from public, anon, authenticated;
revoke all on public.workspace_business_verification_audit from public, anon, authenticated;

create schema if not exists private_workspace_verify;
revoke all on schema private_workspace_verify from public, anon, authenticated;
grant usage on schema private_workspace_verify to authenticated;

create or replace function private_workspace_verify.can_manage_workspace(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner','admin')
  );
$$;
revoke all on function private_workspace_verify.can_manage_workspace(uuid) from public, anon;
grant execute on function private_workspace_verify.can_manage_workspace(uuid) to authenticated;

create or replace function private_workspace_verify.can_upload_object(p_object_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_business_verifications v
    where v.workspace_id::text = split_part(coalesce(p_object_path,''), '/', 1)
      and v.status in ('draft','needs_information','rejected')
      and private_workspace_verify.can_manage_workspace(v.workspace_id)
      and coalesce(array_length(string_to_array(p_object_path,'/'),1),0) = 2
      and p_object_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}[.](pdf|png|jpg)$'
      and (select count(*) from public.workspace_business_documents d where d.workspace_id = v.workspace_id) < 5
  );
$$;
revoke all on function private_workspace_verify.can_upload_object(text) from public, anon;
grant execute on function private_workspace_verify.can_upload_object(text) to authenticated;

create or replace function private_workspace_verify.can_read_object(p_object_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_business_documents d
    where d.object_path = p_object_path
      and (
        private_workspace_verify.can_manage_workspace(d.workspace_id)
        or private.is_platform_admin()
      )
  );
$$;
revoke all on function private_workspace_verify.can_read_object(text) from public, anon;
grant execute on function private_workspace_verify.can_read_object(text) to authenticated;

create or replace function private_workspace_verify.can_delete_object(p_object_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_business_verifications v
    where v.workspace_id::text = split_part(coalesce(p_object_path,''), '/', 1)
      and v.status in ('draft','needs_information','rejected')
      and private_workspace_verify.can_manage_workspace(v.workspace_id)
      and coalesce(array_length(string_to_array(p_object_path,'/'),1),0) = 2
  );
$$;
revoke all on function private_workspace_verify.can_delete_object(text) from public, anon;
grant execute on function private_workspace_verify.can_delete_object(text) to authenticated;

create or replace function private_workspace_verify.save_business_profile(
  p_workspace_id uuid,
  p_legal_name text,
  p_display_name text,
  p_entity_type text,
  p_registration_authority text,
  p_registration_number text,
  p_business_address text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_workspace_id uuid;
  v_previous_status text;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_workspace_id is null or not private_workspace_verify.can_manage_workspace(p_workspace_id) then
    raise exception 'Only the workspace owner or admin can manage business verification' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_legal_name,''))) not between 2 and 180
     or char_length(btrim(coalesce(p_display_name,''))) not between 2 and 120
     or p_entity_type not in ('sole_proprietorship','partnership','corporation','cooperative','other')
     or p_registration_authority not in ('DTI','SEC','CDA','BIR','LGU','OTHER')
     or char_length(btrim(coalesce(p_registration_number,''))) not between 2 and 100
     or char_length(btrim(coalesce(p_business_address,''))) not between 5 and 300
  then
    raise exception 'Complete the required business and registration details' using errcode = '22023';
  end if;

  select status into v_previous_status
  from public.workspace_business_verifications
  where workspace_id = p_workspace_id
  for update;

  if found and v_previous_status not in ('draft','needs_information','rejected') then
    raise exception 'Business details are locked while verification is pending or after approval' using errcode = '42501';
  end if;

  insert into public.workspace_business_verifications(
    workspace_id,business_legal_name,business_display_name,entity_type,
    registration_authority,registration_number,business_address,status,created_by,updated_at
  )
  values (
    p_workspace_id,btrim(p_legal_name),btrim(p_display_name),p_entity_type,
    p_registration_authority,btrim(p_registration_number),btrim(p_business_address),
    'draft',v_actor,now()
  )
  on conflict(workspace_id) do update set
    business_legal_name=excluded.business_legal_name,
    business_display_name=excluded.business_display_name,
    entity_type=excluded.entity_type,
    registration_authority=excluded.registration_authority,
    registration_number=excluded.registration_number,
    business_address=excluded.business_address,
    updated_at=now()
  where public.workspace_business_verifications.status in ('draft','needs_information','rejected')
  returning workspace_id into v_workspace_id;

  if v_workspace_id is null then
    raise exception 'Business details cannot be changed at the current verification stage' using errcode = '42501';
  end if;

  insert into public.workspace_business_verification_audit(
    workspace_id,actor_user_id,action,from_status,to_status
  ) values (
    p_workspace_id,v_actor,'profile_saved',v_previous_status,coalesce(v_previous_status,'draft')
  );

  return jsonb_build_object('workspace_id',p_workspace_id,'status',coalesce(v_previous_status,'draft'));
end;
$$;
revoke all on function private_workspace_verify.save_business_profile(uuid,text,text,text,text,text,text) from public, anon;
grant execute on function private_workspace_verify.save_business_profile(uuid,text,text,text,text,text,text) to authenticated;

create or replace function private_workspace_verify.add_business_document(
  p_workspace_id uuid,
  p_object_path text,
  p_original_file_name text,
  p_mime_type text,
  p_file_size bigint,
  p_document_type text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status text;
  v_document_id uuid;
  v_count integer;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_workspace_id is null or not private_workspace_verify.can_manage_workspace(p_workspace_id) then
    raise exception 'Only the workspace owner or admin can upload business documents' using errcode = '42501';
  end if;
  if p_object_path is null
     or p_object_path !~ ('^' || p_workspace_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](pdf|png|jpg)$')
     or char_length(btrim(coalesce(p_original_file_name,''))) not between 1 and 180
     or p_mime_type not in ('application/pdf','image/jpeg','image/png')
     or p_file_size not between 1 and 10485760
     or p_document_type not in ('business_registration','tax_registration','local_permit','supporting_document')
  then
    raise exception 'The uploaded document is invalid or exceeds the allowed size and format' using errcode = '22023';
  end if;

  select status into v_status from public.workspace_business_verifications
  where workspace_id = p_workspace_id for update;
  if not found or v_status not in ('draft','needs_information','rejected') then
    raise exception 'Save your profile first. Documents cannot be changed while a review is pending or after approval' using errcode = '42501';
  end if;

  select count(*) into v_count from public.workspace_business_documents where workspace_id = p_workspace_id;
  if v_count >= 5 then raise exception 'A maximum of five supporting documents is allowed' using errcode = '22023'; end if;

  insert into public.workspace_business_documents(
    workspace_id,object_path,original_file_name,mime_type,file_size,document_type,uploaded_by
  ) values (
    p_workspace_id,p_object_path,btrim(p_original_file_name),p_mime_type,p_file_size,p_document_type,v_actor
  ) returning id into v_document_id;

  insert into public.workspace_business_verification_audit(
    workspace_id,actor_user_id,action,from_status,to_status
  ) values (p_workspace_id,v_actor,'document_uploaded',v_status,v_status);

  return jsonb_build_object('document_id',v_document_id);
end;
$$;
revoke all on function private_workspace_verify.add_business_document(uuid,text,text,text,bigint,text) from public, anon;
grant execute on function private_workspace_verify.add_business_document(uuid,text,text,text,bigint,text) to authenticated;

create or replace function private_workspace_verify.remove_business_document(p_document_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_path text;
  v_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select d.workspace_id,d.object_path,v.status
  into v_workspace_id,v_path,v_status
  from public.workspace_business_documents d
  join public.workspace_business_verifications v on v.workspace_id=d.workspace_id
  where d.id=p_document_id
  for update of d,v;
  if not found or not private_workspace_verify.can_manage_workspace(v_workspace_id)
     or v_status not in ('draft','needs_information','rejected') then
    raise exception 'This document cannot be removed at the current verification stage' using errcode = '42501';
  end if;
  delete from public.workspace_business_documents where id=p_document_id;
  insert into public.workspace_business_verification_audit(
    workspace_id,actor_user_id,action,from_status,to_status
  ) values (v_workspace_id,auth.uid(),'document_removed',v_status,v_status);
  return v_path;
end;
$$;
revoke all on function private_workspace_verify.remove_business_document(uuid) from public, anon;
grant execute on function private_workspace_verify.remove_business_document(uuid) to authenticated;

create or replace function private_workspace_verify.submit_business_profile(p_workspace_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_status text;
  v_document_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_workspace_id is null or not private_workspace_verify.can_manage_workspace(p_workspace_id) then
    raise exception 'Only workspace owner or admin can submit business verification' using errcode = '42501';
  end if;
  select status into v_status from public.workspace_business_verifications
  where workspace_id=p_workspace_id for update;
  if not found or v_status not in ('draft','needs_information','rejected') then
    raise exception 'This verification cannot be submitted at the current stage' using errcode = '42501';
  end if;
  select count(*) into v_document_count from public.workspace_business_documents where workspace_id=p_workspace_id;
  if v_document_count < 1 then
    raise exception 'Upload at least one DTI, SEC, CDA, BIR, LGU, or other supporting registration document' using errcode = '22023';
  end if;

  update public.workspace_business_verifications
  set status='pending',submitted_at=now(),reviewed_at=null,reviewed_by=null,reviewer_note=null,updated_at=now()
  where workspace_id=p_workspace_id;

  insert into public.workspace_business_verification_audit(
    workspace_id,actor_user_id,action,from_status,to_status
  ) values (p_workspace_id,auth.uid(),'submitted',v_status,'pending');

  return jsonb_build_object('workspace_id',p_workspace_id,'status','pending');
end;
$$;
revoke all on function private_workspace_verify.submit_business_profile(uuid) from public, anon;
grant execute on function private_workspace_verify.submit_business_profile(uuid) to authenticated;

create or replace function private_workspace_verify.get_business_verification(p_workspace_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_workspace_id is null
     or not private_workspace_verify.can_manage_workspace(p_workspace_id)
        and not private.is_platform_admin() then
    raise exception 'You do not have access to this workspace verification record' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'workspace',jsonb_build_object('id',w.id,'name',w.name,'slug',w.slug,'created_at',w.created_at),
    'profile',case when v.workspace_id is null then null else jsonb_build_object(
      'legal_name',v.business_legal_name,'display_name',v.business_display_name,
      'entity_type',v.entity_type,'registration_authority',v.registration_authority,
      'registration_number',v.registration_number,'business_address',v.business_address,
      'status',v.status,'submitted_at',v.submitted_at,'reviewed_at',v.reviewed_at,
      'reviewer_note',v.reviewer_note
    ) end,
    'documents',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',d.id,'file_name',d.original_file_name,'mime_type',d.mime_type,
        'file_size',d.file_size,'document_type',d.document_type,
        'uploaded_at',d.uploaded_at,'object_path',d.object_path
      ) order by d.uploaded_at asc)
      from public.workspace_business_documents d where d.workspace_id=p_workspace_id
    ),'[]'::jsonb),
    'audit',coalesce((
      select jsonb_agg(jsonb_build_object(
        'action',a.action,'from_status',a.from_status,'to_status',a.to_status,
        'note',a.note,'created_at',a.created_at
      ) order by a.created_at desc)
      from public.workspace_business_verification_audit a where a.workspace_id=p_workspace_id
    ),'[]'::jsonb)
  ) into v_result
  from public.workspaces w
  left join public.workspace_business_verifications v on v.workspace_id=w.id
  where w.id=p_workspace_id;
  return v_result;
end;
$$;
revoke all on function private_workspace_verify.get_business_verification(uuid) from public, anon;
grant execute on function private_workspace_verify.get_business_verification(uuid) to authenticated;

create or replace function private_workspace_verify.list_platform_tenants()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_tenants jsonb;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 verification required' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc),'[]'::jsonb)
  into v_tenants
  from (
    select w.id as workspace_id,w.name as workspace_name,w.slug,w.created_at,
      coalesce((select u.email from public.workspace_members wm
        join auth.users u on u.id=wm.user_id
        where wm.workspace_id=w.id order by case wm.role when 'owner' then 0 when 'admin' then 1 else 2 end,wm.created_at limit 1),'') as primary_contact_email,
      (select count(*) from public.workspace_members wm where wm.workspace_id=w.id) as member_count,
      (select count(*) from public.events e where e.workspace_id=w.id) as event_count,
      coalesce(v.status,'not_submitted') as verification_status,
      v.business_legal_name,v.registration_authority,v.submitted_at,v.reviewed_at
    from public.workspaces w
    left join public.workspace_business_verifications v on v.workspace_id=w.id
    order by w.created_at desc
    limit 200
  ) t;
  return jsonb_build_object('tenants',v_tenants);
end;
$$;
revoke all on function private_workspace_verify.list_platform_tenants() from public, anon;
grant execute on function private_workspace_verify.list_platform_tenants() to authenticated;

create or replace function private_workspace_verify.list_platform_verifications(p_status text default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_items jsonb;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 verification required' using errcode = '42501';
  end if;
  if p_status is not null and p_status not in ('draft','pending','needs_information','verified','rejected') then
    raise exception 'Invalid verification status' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.submitted_at desc nulls last,t.workspace_name),'[]'::jsonb)
  into v_items
  from (
    select v.workspace_id,w.name as workspace_name,w.slug,v.business_legal_name,
      v.business_display_name,v.entity_type,v.registration_authority,v.registration_number,
      v.business_address,v.status,v.submitted_at,v.reviewed_at,v.reviewer_note,
      (select u.email from public.workspace_members wm join auth.users u on u.id=wm.user_id
       where wm.workspace_id=w.id order by case wm.role when 'owner' then 0 when 'admin' then 1 else 2 end,wm.created_at limit 1) as primary_contact_email,
      (select count(*) from public.workspace_business_documents d where d.workspace_id=w.id) as document_count
    from public.workspace_business_verifications v
    join public.workspaces w on w.id=v.workspace_id
    where p_status is null or v.status=p_status
  ) t;
  return jsonb_build_object('verifications',v_items);
end;
$$;
revoke all on function private_workspace_verify.list_platform_verifications(text) from public, anon;
grant execute on function private_workspace_verify.list_platform_verifications(text) to authenticated;

create or replace function private_workspace_verify.review_business_verification(
  p_workspace_id uuid,p_decision text,p_note text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_status text;
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 verification required' using errcode = '42501';
  end if;
  if p_decision not in ('verified','needs_information','rejected') then
    raise exception 'Choose a valid verification decision' using errcode = '22023';
  end if;
  if p_decision <> 'verified' and char_length(btrim(coalesce(p_note,''))) < 5 then
    raise exception 'Add a clear reason or requested correction for this decision' using errcode = '22023';
  end if;
  if p_note is not null and char_length(p_note)>1200 then
    raise exception 'Review note must be 1,200 characters or fewer' using errcode = '22023';
  end if;

  select status into v_status from public.workspace_business_verifications
  where workspace_id=p_workspace_id for update;
  if not found or v_status <> 'pending' then
    raise exception 'Only submitted verification requests can be reviewed' using errcode = '42501';
  end if;
  if p_decision='verified' and not exists (
    select 1 from public.workspace_business_documents d where d.workspace_id=p_workspace_id
  ) then
    raise exception 'A business registration document is required before approval' using errcode = '22023';
  end if;

  update public.workspace_business_verifications
  set status=p_decision,reviewed_at=now(),reviewed_by=auth.uid(),
      reviewer_note=nullif(btrim(coalesce(p_note,'')),''),updated_at=now()
  where workspace_id=p_workspace_id;

  insert into public.workspace_business_verification_audit(
    workspace_id,actor_user_id,action,from_status,to_status,note
  ) values (
    p_workspace_id,auth.uid(),p_decision,v_status,p_decision,
    nullif(btrim(coalesce(p_note,'')),'')
  );
  return jsonb_build_object('workspace_id',p_workspace_id,'status',p_decision);
end;
$$;
revoke all on function private_workspace_verify.review_business_verification(uuid,text,text) from public, anon;
grant execute on function private_workspace_verify.review_business_verification(uuid,text,text) to authenticated;

create or replace function public.save_workspace_business_profile(
  p_workspace_id uuid,p_legal_name text,p_display_name text,p_entity_type text,
  p_registration_authority text,p_registration_number text,p_business_address text
)
returns jsonb language sql security invoker set search_path = ''
as $$ select private_workspace_verify.save_business_profile(
  p_workspace_id,p_legal_name,p_display_name,p_entity_type,
  p_registration_authority,p_registration_number,p_business_address
); $$;
revoke all on function public.save_workspace_business_profile(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.save_workspace_business_profile(uuid,text,text,text,text,text,text) to authenticated;

create or replace function public.add_workspace_business_document(
  p_workspace_id uuid,p_object_path text,p_original_file_name text,p_mime_type text,p_file_size bigint,p_document_type text
)
returns jsonb language sql security invoker set search_path = ''
as $$ select private_workspace_verify.add_business_document(
  p_workspace_id,p_object_path,p_original_file_name,p_mime_type,p_file_size,p_document_type
); $$;
revoke all on function public.add_workspace_business_document(uuid,text,text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.add_workspace_business_document(uuid,text,text,text,bigint,text) to authenticated;

create or replace function public.remove_workspace_business_document(p_document_id uuid)
returns text language sql security invoker set search_path = ''
as $$ select private_workspace_verify.remove_business_document(p_document_id); $$;
revoke all on function public.remove_workspace_business_document(uuid) from public, anon, authenticated;
grant execute on function public.remove_workspace_business_document(uuid) to authenticated;

create or replace function public.submit_workspace_business_verification(p_workspace_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private_workspace_verify.submit_business_profile(p_workspace_id); $$;
revoke all on function public.submit_workspace_business_verification(uuid) from public, anon, authenticated;
grant execute on function public.submit_workspace_business_verification(uuid) to authenticated;

create or replace function public.get_workspace_business_verification(p_workspace_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private_workspace_verify.get_business_verification(p_workspace_id); $$;
revoke all on function public.get_workspace_business_verification(uuid) from public, anon, authenticated;
grant execute on function public.get_workspace_business_verification(uuid) to authenticated;

create or replace function public.list_platform_tenants()
returns jsonb language sql security invoker set search_path = ''
as $$ select private_workspace_verify.list_platform_tenants(); $$;
revoke all on function public.list_platform_tenants() from public, anon, authenticated;
grant execute on function public.list_platform_tenants() to authenticated;

create or replace function public.list_platform_verifications(p_status text default null)
returns jsonb language sql security invoker set search_path = ''
as $$ select private_workspace_verify.list_platform_verifications(p_status); $$;
revoke all on function public.list_platform_verifications(text) from public, anon, authenticated;
grant execute on function public.list_platform_verifications(text) to authenticated;

create or replace function public.get_platform_tenant_verification(p_workspace_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private_workspace_verify.get_business_verification(p_workspace_id); $$;
revoke all on function public.get_platform_tenant_verification(uuid) from public, anon, authenticated;
grant execute on function public.get_platform_tenant_verification(uuid) to authenticated;

create or replace function public.review_workspace_business_verification(p_workspace_id uuid,p_decision text,p_note text default null)
returns jsonb language sql security invoker set search_path = ''
as $$ select private_workspace_verify.review_business_verification(p_workspace_id,p_decision,p_note); $$;
revoke all on function public.review_workspace_business_verification(uuid,text,text) from public, anon, authenticated;
grant execute on function public.review_workspace_business_verification(uuid,text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'evendia-business-verification',
  'Evendia business verification',
  false,
  10485760,
  array['application/pdf','image/jpeg','image/png']::text[]
)
on conflict(id) do update set
  name=excluded.name,public=false,file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists evendia_business_verification_upload on storage.objects;
create policy evendia_business_verification_upload
on storage.objects for insert to authenticated
with check (
  bucket_id='evendia-business-verification'
  and private_workspace_verify.can_upload_object(name)
);

drop policy if exists evendia_business_verification_read on storage.objects;
create policy evendia_business_verification_read
on storage.objects for select to authenticated
using (
  bucket_id='evendia-business-verification'
  and private_workspace_verify.can_read_object(name)
);

drop policy if exists evendia_business_verification_delete on storage.objects;
create policy evendia_business_verification_delete
on storage.objects for delete to authenticated
using (
  bucket_id='evendia-business-verification'
  and private_workspace_verify.can_delete_object(name)
);
