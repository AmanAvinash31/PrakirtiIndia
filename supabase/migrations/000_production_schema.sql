-- Prakirti Bharat production schema. Run once on a fresh Supabase project.

create extension if not exists pgcrypto;
create extension if not exists citext;

do $$ begin
  create type public.submission_status as enum ('new','reviewing','approved','forwarded','closed','rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_status as enum ('draft','active','funding','completed','archived');
exception when duplicate_object then null; end $$;

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  role text not null default 'viewer'
    check (role in ('owner','admin','editor','legal_approver','finance_approver','viewer')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.impact_metrics (
  id uuid primary key default gen_random_uuid(),
  metric_key text not null unique,
  label text not null,
  value_number numeric,
  display_value text not null,
  unit text,
  source_name text, source_url text, source_date date,
  verified boolean not null default false,
  verified_by text, verified_at timestamptz,
  review_due date,
  published boolean not null default false,
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint impact_publish_guard check (
    published = false or (
      verified = true and source_name is not null and source_url is not null
      and source_date is not null and verified_by is not null
      and verified_at is not null and review_due is not null))
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  project_slug text not null unique,
  title text not null, issue text not null, state text not null, city text,
  summary text not null, description text, partner_name text,
  permission_status text not null default 'unknown',
  budget_total numeric, amount_raised numeric, volunteer_needed int,
  progress_percent int not null default 0 check (progress_percent between 0 and 100),
  image_url text,
  status public.project_status not null default 'draft',
  source_name text, source_url text, source_date date,
  verified boolean not null default false,
  verified_by text, verified_at timestamptz,
  review_due date,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_publish_guard check (
    published = false or (
      verified = true and source_name is not null and source_url is not null
      and source_date is not null and verified_by is not null
      and verified_at is not null and review_due is not null
      and permission_status in ('approved','not_required')))
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null unique,
  title text not null, issue text not null, state text not null, city text, venue text,
  starts_at timestamptz not null, ends_at timestamptz,
  capacity int check (capacity is null or capacity > 0),
  spots_available int, age_rule text, safety_note text,
  source_name text, source_url text, source_date date,
  verified boolean not null default false,
  verified_by text, verified_at timestamptz,
  review_due date,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_capacity_guard check (capacity is null or spots_available is null or spots_available <= capacity),
  constraint event_publish_guard check (
    published = false or (
      verified = true and source_name is not null and source_url is not null
      and source_date is not null and verified_by is not null
      and verified_at is not null and review_due is not null))
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  resource_slug text not null unique,
  title text not null, category text not null, audience text, summary text not null,
  file_url text, external_url text,
  source_name text, source_url text, source_date date,
  reviewed_by text, reviewed_at timestamptz, review_due date,
  published boolean not null default false,
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resource_publish_guard check (
    published = false or (
      reviewed_by is not null and reviewed_at is not null and review_due is not null
      and (file_url is not null or external_url is not null)))
);

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  partner_slug text not null unique,
  name text not null, partner_type text not null,
  state text, city text, website_url text,
  signed_mou boolean not null default false, mou_date date,
  verified boolean not null default false,
  verified_by text, verified_at timestamptz, review_due date,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint partner_publish_guard check (
    published = false or (
      verified = true and signed_mou = true and mou_date is not null
      and verified_by is not null and verified_at is not null and review_due is not null))
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  name text not null, email citext not null, state text not null,
  language text not null default 'en' check (language in ('en','hi')),
  consent boolean not null check (consent),
  source text not null default 'website',
  ip_hash text, created_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  unique (email, source)
);

create table if not exists public.volunteer_registrations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  email citext not null, city text not null, state text not null, interest text,
  age_confirmed boolean not null check (age_confirmed),
  consent boolean not null check (consent),
  status public.submission_status not null default 'new',
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pledges (
  id uuid primary key default gen_random_uuid(),
  email citext not null,
  habits text[] not null check (cardinality(habits) >= 3),
  language text not null default 'en' check (language in ('en','hi')),
  consent boolean not null check (consent),
  ip_hash text, created_at timestamptz not null default now()
);

create table if not exists public.environment_reports (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  location_text text not null check (char_length(location_text) between 3 and 160),
  description text not null check (char_length(description) between 20 and 700),
  reporter_email citext, photo_path text,
  consent_to_forward boolean not null check (consent_to_forward),
  status public.submission_status not null default 'new',
  public_reference text not null unique default upper(substr(encode(gen_random_bytes(8),'hex'),1,10)),
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.data_review_log (
  id uuid primary key default gen_random_uuid(),
  table_name text not null, record_key text not null,
  action text not null, reason text not null,
  previous_published boolean, created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_email text, table_name text not null, record_key text,
  action text not null, payload jsonb, created_at timestamptz not null default now()
);
create table if not exists public.rate_limits (
  key_hash text not null, route text not null, window_start timestamptz not null,
  request_count int not null default 1,
  primary key (key_hash, route, window_start)
);

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;

do $$ declare r text;
begin
  foreach r in array array['impact_metrics','projects','events','resources','partners','volunteer_registrations','environment_reports']
  loop
    execute format('drop trigger if exists trg_%s_updated on public.%I', r, r);
    execute format('create trigger trg_%s_updated before update on public.%I for each row execute function public.set_updated_at()', r, r);
  end loop;
end $$;

create or replace function public.current_user_role() returns text
language sql stable security definer set search_path = public as $$
  select au.role from public.admin_users au
  where lower(au.email) = lower(coalesce(auth.jwt() ->> 'email','')) and au.active = true limit 1;
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_user_role() in ('owner','admin','editor','legal_approver','finance_approver');
$$;

create or replace function public.is_owner_or_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_user_role() in ('owner','admin');
$$;

create or replace function public.guard_sensitive_publish() returns trigger
language plpgsql security definer set search_path = public as $$
declare actor_role text;
begin
  actor_role := public.current_user_role();
  if new.published = true and coalesce(old.published,false) = false then
    if actor_role is null or actor_role in ('editor','viewer') then
      raise exception 'Role % cannot publish this record', coalesce(actor_role,'none');
    end if;
    if new.verified_by is null then new.verified_by := coalesce(auth.jwt() ->> 'email','system'); end if;
    if new.verified_at is null then new.verified_at := now(); end if;
  end if;
  return new;
end $$;

do $$ declare r text;
begin
  foreach r in array array['impact_metrics','projects','partners']
  loop
    execute format('drop trigger if exists trg_%s_guard on public.%I', r, r);
    execute format('create trigger trg_%s_guard before update on public.%I for each row execute function public.guard_sensitive_publish()', r, r);
  end loop;
end $$;

create or replace function public.consume_rate_limit(p_key_hash text, p_route text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare bucket timestamptz; current_count int;
begin
  bucket := to_timestamp(floor(extract(epoch from now())/p_window_seconds)*p_window_seconds);
  insert into public.rate_limits(key_hash,route,window_start,request_count)
  values (p_key_hash,p_route,bucket,1)
  on conflict (key_hash,route,window_start)
  do update set request_count = public.rate_limits.request_count + 1
  returning request_count into current_count;
  delete from public.rate_limits where window_start < now() - interval '2 days';
  return current_count <= p_limit;
end $$;
revoke all on function public.consume_rate_limit(text,text,int,int) from public, anon, authenticated;

create or replace function public.expire_stale_public_data() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in update public.impact_metrics set published = false
    where published = true and review_due < current_date returning metric_key loop
    insert into public.data_review_log(table_name,record_key,action,reason,previous_published)
    values ('impact_metrics',r.metric_key,'auto_unpublished','review_due passed',true);
  end loop;
  for r in update public.projects set published = false
    where published = true and review_due < current_date returning project_slug loop
    insert into public.data_review_log(table_name,record_key,action,reason,previous_published)
    values ('projects',r.project_slug,'auto_unpublished','review_due passed',true);
  end loop;
  for r in update public.events set published = false
    where published = true and review_due < current_date returning event_slug loop
    insert into public.data_review_log(table_name,record_key,action,reason,previous_published)
    values ('events',r.event_slug,'auto_unpublished','review_due passed',true);
  end loop;
  for r in update public.resources set published = false
    where published = true and review_due < current_date returning resource_slug loop
    insert into public.data_review_log(table_name,record_key,action,reason,previous_published)
    values ('resources',r.resource_slug,'auto_unpublished','review_due passed',true);
  end loop;
  for r in update public.partners set published = false
    where published = true and review_due < current_date returning partner_slug loop
    insert into public.data_review_log(table_name,record_key,action,reason,previous_published)
    values ('partners',r.partner_slug,'auto_unpublished','review_due passed',true);
  end loop;
end $$;

create or replace view public.public_impact_metrics as
select metric_key,label,value_number,display_value,unit,source_name,source_url,source_date,sort_order,updated_at
from public.impact_metrics
where published = true and verified = true and (review_due is null or review_due >= current_date);
create or replace view public.public_projects as
select project_slug,title,issue,state,city,summary,description,partner_name,budget_total,amount_raised,
       volunteer_needed,progress_percent,image_url,source_name,source_url,source_date,updated_at
from public.projects
where published = true and verified = true and (review_due is null or review_due >= current_date);

create or replace view public.public_events as
select event_slug,title,issue,state,city,venue,starts_at,ends_at,capacity,spots_available,
       age_rule,safety_note,source_name,source_url,source_date,updated_at
from public.events
where published = true and verified = true and starts_at >= now() - interval '12 hours'
  and (review_due is null or review_due >= current_date);

create or replace view public.public_resources as
select resource_slug,title,category,audience,summary,file_url,external_url,
       source_name,source_url,source_date,sort_order,updated_at
from public.resources
where published = true and (review_due is null or review_due >= current_date);

create or replace view public.public_partners as
select partner_slug,name,partner_type,state,city,website_url,updated_at
from public.partners
where published = true and verified = true and (review_due is null or review_due >= current_date);

alter table public.admin_users enable row level security;
alter table public.impact_metrics enable row level security;
alter table public.projects enable row level security;
alter table public.events enable row level security;
alter table public.resources enable row level security;
alter table public.partners enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.volunteer_registrations enable row level security;
alter table public.pledges enable row level security;
alter table public.environment_reports enable row level security;
alter table public.data_review_log enable row level security;
alter table public.audit_log enable row level security;
alter table public.rate_limits enable row level security;

do $$ declare t text;
begin
  foreach t in array array['impact_metrics','projects','events','resources','partners']
  loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
  foreach t in array array['newsletter_subscribers','volunteer_registrations','pledges','environment_reports']
  loop
    execute format('drop policy if exists admin_read on public.%I', t);
    execute format('create policy admin_read on public.%I for select to authenticated using (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists admin_users_self on public.admin_users;
create policy admin_users_self on public.admin_users for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email','')));

drop policy if exists admin_users_manage on public.admin_users;
create policy admin_users_manage on public.admin_users for all to authenticated
  using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());

drop policy if exists review_log_admin on public.data_review_log;
create policy review_log_admin on public.data_review_log for select to authenticated using (public.is_admin());

drop policy if exists audit_admin_read on public.audit_log;
create policy audit_admin_read on public.audit_log for select to authenticated using (public.is_admin());

drop policy if exists audit_admin_write on public.audit_log;
create policy audit_admin_write on public.audit_log for insert to authenticated with check (public.is_admin());

grant select on public.public_impact_metrics, public.public_projects, public.public_events,
                public.public_resources, public.public_partners to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule('pb_expire_stale') where exists (select 1 from cron.job where jobname = 'pb_expire_stale');
    perform cron.schedule('pb_expire_stale','15 2 * * *','select public.expire_stale_public_data();');
  end if;
end $$;
