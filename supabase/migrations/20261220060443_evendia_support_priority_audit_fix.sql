-- Store old/new priority values in a single immutable audit insertion.
create or replace function private.update_support_case(p_case_id uuid,p_status text,p_priority text,p_note text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_case public.support_cases%rowtype;
  v_note text := btrim(coalesce(p_note,''));
  v_actor_email text;
begin
  if v_actor is null or not private.is_platform_admin() then
    raise exception 'Platform administrator AAL2 authorization required' using errcode='42501';
  end if;
  if p_status not in ('open','in_progress','waiting_on_requester','resolved','closed') then
    raise exception 'Choose a valid support status' using errcode='22023';
  end if;
  if p_priority not in ('normal','high','urgent') then
    raise exception 'Choose a valid support priority' using errcode='22023';
  end if;
  if char_length(v_note)<5 or char_length(v_note)>1500 then
    raise exception 'Add an administrator note between 5 and 1,500 characters' using errcode='22023';
  end if;

  select * into v_case from public.support_cases c where c.id=p_case_id for update;
  if not found then raise exception 'Support case not found' using errcode='P0002'; end if;
  select u.email into v_actor_email from auth.users u where u.id=v_actor;

  update public.support_cases
  set status=p_status,priority=p_priority,updated_at=now(),
      closed_at=case when p_status='closed' then now() else null end
  where id=p_case_id;

  if v_case.status is distinct from p_status then
    insert into public.support_case_audit(case_id,actor_id,actor_label,action,old_status,new_status,note)
    values(p_case_id,v_actor,coalesce(v_actor_email,'Platform administrator'),'status_changed',v_case.status,p_status,v_note);
  end if;
  if v_case.priority is distinct from p_priority then
    insert into public.support_case_audit(case_id,actor_id,actor_label,action,old_priority,new_priority,note)
    values(p_case_id,v_actor,coalesce(v_actor_email,'Platform administrator'),'priority_changed',v_case.priority,p_priority,v_note);
  end if;
  return jsonb_build_object('id',p_case_id,'status',p_status,'priority',p_priority);
end;
$$;
