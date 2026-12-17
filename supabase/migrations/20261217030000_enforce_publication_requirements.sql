-- Enforce publication quality at the database boundary, including legal-approver actions.
-- Frontend validation is helpful UX, but must not be the only publication gate.

create or replace function public.guard_publication_requirements()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if not coalesce(new.published, false) then
    return new;
  end if;

  if nullif(btrim(new.source_name), '') is null
     or nullif(btrim(new.source_url), '') is null
     or new.source_url !~* '^https://[^[:space:]]+$'
     or new.source_date is null
     or new.review_due is null
     or new.review_due < current_date then
    raise exception 'Published content requires a named source, HTTPS source URL, source date and a current review due date';
  end if;

  if tg_table_name = 'projects' then
    if new.permission_status not in ('approved', 'not_required') then
      raise exception 'Projects require approved or not-required permission status before publication';
    end if;
  elsif tg_table_name = 'events' then
    if new.starts_at < now() - interval '12 hours' then
      raise exception 'Events cannot be published after their start time has passed';
    end if;
  elsif tg_table_name = 'resources' then
    if nullif(btrim(new.reviewed_by), '') is null
       or new.reviewed_at is null
       or (nullif(btrim(new.file_url), '') is null
           and nullif(btrim(new.external_url), '') is null) then
      raise exception 'Published resources require a reviewer and a file or external URL';
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists trg_z_projects_publication_requirements on public.projects;
create trigger trg_z_projects_publication_requirements
before insert or update on public.projects
for each row execute function public.guard_publication_requirements();

drop trigger if exists trg_z_events_publication_requirements on public.events;
create trigger trg_z_events_publication_requirements
before insert or update on public.events
for each row execute function public.guard_publication_requirements();

drop trigger if exists trg_z_resources_publication_requirements on public.resources;
create trigger trg_z_resources_publication_requirements
before insert or update on public.resources
for each row execute function public.guard_publication_requirements();

comment on function public.guard_publication_requirements() is
'Database-enforced publication requirements for projects, events and resources. Runs after role/verification triggers by trigger-name ordering.';
