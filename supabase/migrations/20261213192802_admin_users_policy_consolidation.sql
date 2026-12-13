-- Consolidate admin_users SELECT policy while preserving the existing owner/admin and configured-admin access model.
drop policy if exists admin_users_manage_role on public.admin_users;
drop policy if exists admin_users_read_role on public.admin_users;

create policy admin_users_read_role
  on public.admin_users
  for select
  to authenticated
  using (public.can_read_admin_data() or public.is_owner_or_admin());

create policy admin_users_insert_role
  on public.admin_users
  for insert
  to authenticated
  with check (public.is_owner_or_admin());

create policy admin_users_update_role
  on public.admin_users
  for update
  to authenticated
  using (public.is_owner_or_admin())
  with check (public.is_owner_or_admin());

create policy admin_users_delete_role
  on public.admin_users
  for delete
  to authenticated
  using (public.is_owner_or_admin());
