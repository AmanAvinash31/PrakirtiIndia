create or replace function public.guard_content_roles()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  r text := public.current_user_role();
  t text := tg_table_name;
begin
  if tg_op = 'DELETE' then
    if r not in ('owner', 'admin') then
      raise exception 'Only owner or admin may delete content';
    end if;
    return old;
  end if;

  if r in ('owner', 'admin') then
    return new;
  end if;

  if r = 'editor' then
    if coalesce(new.published, false) then
      raise exception 'Editors may only save unpublished drafts';
    end if;
    if tg_op = 'UPDATE' and coalesce(old.published, false) then
      raise exception 'Editors cannot modify published records';
    end if;
    return new;
  end if;

  if r = 'legal_approver' and t in ('projects', 'events', 'partners') then
    if tg_op = 'INSERT' then
      raise exception 'Approvers cannot create records';
    end if;
    if (to_jsonb(new) - array['published', 'verified', 'verified_by', 'verified_at', 'updated_at'])
       is distinct from
       (to_jsonb(old) - array['published', 'verified', 'verified_by', 'verified_at', 'updated_at']) then
      raise exception 'Legal approvers may only approve or unpublish records';
    end if;
    if new.published then
      new.verified := true;
      new.verified_by := coalesce(auth.jwt() ->> 'email', 'legal-approver');
      new.verified_at := now();
    end if;
    return new;
  end if;

  if r = 'finance_approver' and t = 'impact_metrics' then
    if tg_op = 'INSERT' then
      raise exception 'Approvers cannot create records';
    end if;
    if (to_jsonb(new) - array['published', 'verified_by', 'verified_at', 'updated_at'])
       is distinct from
       (to_jsonb(old) - array['published', 'verified_by', 'verified_at', 'updated_at']) then
      raise exception 'Finance approvers may only approve or unpublish impact metrics';
    end if;
    if new.published then
      new.verified_by := coalesce(auth.jwt() ->> 'email', 'finance-approver');
      new.verified_at := now();
    end if;
    return new;
  end if;

  raise exception 'Role % cannot modify %', coalesce(r, 'none'), t;
end;
$function$;
