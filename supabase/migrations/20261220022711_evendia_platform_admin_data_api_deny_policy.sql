create policy platform_admins_deny_data_api_access
on public.platform_admins
for all
to anon, authenticated
using (false)
with check (false);
