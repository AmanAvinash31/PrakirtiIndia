-- Prakirti Bharat v2 hardening migration.
-- Apply after 000_production_schema.sql on the production Supabase project.

-- Private report-photo storage. Signed uploads are issued only by the report-upload-url Edge Function.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- Centralised table/role permissions. A non-null role can read the editorial workspace.
create or replace function public.can_read_admin_data()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_user_role() in ('owner','admin','editor','legal_approver','finance_approver','viewer');
$$;

create or replace function public.can_edit_content(p_table text, p_published boolean, p_operation text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare r text := public.current_user_role();
begin
  if r in ('owner','admin') then return true; end if;
  if p_operation = 'delete' then return false; end if;
  if r = 'editor' then return coalesce(p_published,false) = false; end if;
  if r = 'legal_approver' then return p_table in ('projects','events','partners'); end if;
  if r = 'finance_approver' then return p_table = 'impact_metrics'; end if;
  return false;
end $$;

-- Enforce approval boundaries even if a client attempts a direct table update.
create or replace function public.guard_content_roles()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text := public.current_user_role(); t text := tg_table_name;
begin
  if tg_op = 'DELETE' then
    if r not in ('owner','admin') then raise exception 'Only owner or admin may delete content'; end if;
    return old;
  end if;

  if r in ('owner','admin') then return new; end if;

  if r = 'editor' then
    if coalesce(new.published,false) then raise exception 'Editors may only save unpublished drafts'; end if;
    if tg_op = 'UPDATE' and coalesce(old.published,false) then
      raise exception 'Editors cannot modify published records';
    end if;
    return new;
  end if;

  if r = 'legal_approver' and t in ('projects','events','partners') then
    if tg_op = 'INSERT' then raise exception 'Approvers cannot create records'; end if;
    if (to_jsonb(new) - array['published','verified_by','verified_at','updated_at'])
       is distinct from
       (to_jsonb(old) - array['published','verified_by','verified_at','updated_at']) then
      raise exception 'Legal approvers may only approve or unpublish records';
    end if;
    if new.published then
      new.verified_by := coalesce(auth.jwt() ->> 'email', 'legal-approver');
      new.verified_at := now();
    end if;
    return new;
  end if;

  if r = 'finance_approver' and t = 'impact_metrics' then
    if tg_op = 'INSERT' then raise exception 'Approvers cannot create records'; end if;
    if (to_jsonb(new) - array['published','verified_by','verified_at','updated_at'])
       is distinct from
       (to_jsonb(old) - array['published','verified_by','verified_at','updated_at']) then
      raise exception 'Finance approvers may only approve or unpublish impact metrics';
    end if;
    if new.published then
      new.verified_by := coalesce(auth.jwt() ->> 'email', 'finance-approver');
      new.verified_at := now();
    end if;
    return new;
  end if;

  raise exception 'Role % cannot modify %', coalesce(r,'none'), t;
end $$;

-- Replace broad "admin_all" policies with role-aware permissions.
do $$
declare t text;
begin
  foreach t in array array['impact_metrics','projects','events','resources','partners']
  loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('drop policy if exists admin_read_content on public.%I', t);
    execute format('drop policy if exists content_insert_role on public.%I', t);
    execute format('drop policy if exists content_update_role on public.%I', t);
    execute format('drop policy if exists content_delete_role on public.%I', t);

    execute format(
      'create policy admin_read_content on public.%I for select to authenticated using (public.can_read_admin_data())', t
    );
    execute format(
      'create policy content_insert_role on public.%I for insert to authenticated with check (public.can_edit_content(%L, published, %L))',
      t, t, 'insert'
    );
    execute format(
      'create policy content_update_role on public.%I for update to authenticated using (public.can_edit_content(%L, published, %L)) with check (public.can_edit_content(%L, published, %L))',
      t, t, 'update', t, 'update'
    );
    execute format(
      'create policy content_delete_role on public.%I for delete to authenticated using (public.can_edit_content(%L, published, %L))',
      t, t, 'delete'
    );

    execute format('drop trigger if exists trg_%s_role_guard on public.%I', t, t);
    execute format(
      'create trigger trg_%s_role_guard before insert or update or delete on public.%I for each row execute function public.guard_content_roles()',
      t, t
    );
  end loop;
end $$;

-- Admin users may be read by any authenticated configured admin; only owners/admins manage roles.
drop policy if exists admin_users_self on public.admin_users;
drop policy if exists admin_users_manage on public.admin_users;
create policy admin_users_read_role on public.admin_users for select to authenticated
  using (public.can_read_admin_data());
create policy admin_users_manage_role on public.admin_users for all to authenticated
  using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

-- Private photo objects are visible to configured admins only.
drop policy if exists report_photos_admin_read on storage.objects;
create policy report_photos_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and public.is_admin());
drop policy if exists report_photos_admin_delete on storage.objects;
create policy report_photos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'report-photos' and public.is_owner_or_admin());

-- Do not allow anonymous/authenticated clients to enumerate private report records.
revoke all on public.environment_reports from anon, authenticated;
revoke all on public.newsletter_subscribers from anon, authenticated;
revoke all on public.volunteer_registrations from anon, authenticated;
revoke all on public.pledges from anon, authenticated;

grant select on public.public_impact_metrics, public.public_projects, public.public_events,
                public.public_resources, public.public_partners to anon, authenticated;


grant select on public.newsletter_subscribers, public.volunteer_registrations,
              public.pledges, public.environment_reports to authenticated;


-- Operational users may update only the workflow status of reports and volunteer records.
create or replace function public.can_manage_submissions()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_user_role() in ('owner','admin','editor','legal_approver','finance_approver');
$$;

create or replace function public.guard_submission_status_only()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text := public.current_user_role();
begin
  if r in ('owner','admin','editor','legal_approver','finance_approver') then
    if (to_jsonb(new) - array['status','updated_at'])
       is distinct from (to_jsonb(old) - array['status','updated_at']) then
      raise exception 'Operational users may only change submission status';
    end if;
    return new;
  end if;
  raise exception 'Role % cannot update submissions', coalesce(r,'none');
end $$;

drop policy if exists submissions_status_update on public.environment_reports;
create policy submissions_status_update on public.environment_reports for update to authenticated
  using (public.can_manage_submissions()) with check (public.can_manage_submissions());
drop policy if exists volunteers_status_update on public.volunteer_registrations;
create policy volunteers_status_update on public.volunteer_registrations for update to authenticated
  using (public.can_manage_submissions()) with check (public.can_manage_submissions());

drop trigger if exists trg_reports_status_only on public.environment_reports;
create trigger trg_reports_status_only before update on public.environment_reports
  for each row execute function public.guard_submission_status_only();
drop trigger if exists trg_volunteers_status_only on public.volunteer_registrations;
create trigger trg_volunteers_status_only before update on public.volunteer_registrations
  for each row execute function public.guard_submission_status_only();

grant update(status) on public.environment_reports, public.volunteer_registrations to authenticated;
