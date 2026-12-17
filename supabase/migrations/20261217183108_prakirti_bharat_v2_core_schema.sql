-- Additive, namespaced migration. Inspect existing relations and extension schema before applying.
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
set search_path=public,extensions;
grant usage on schema extensions to service_role;

create table public.pb_sources(
 id text primary key, name text not null, url text not null,
 interval_minutes int not null check(interval_minutes>0), stale_hours int not null,
 last_attempt timestamptz, last_success timestamptz, latest timestamptz, last_run jsonb
);
insert into pb_sources(id,name,url,interval_minutes,stale_hours) values
 ('air','OpenAQ','https://openaq.org/',60,12),
 ('fire','NASA FIRMS','https://firms.modaps.eosdis.nasa.gov/',30,12),
 ('quake','USGS','https://earthquake.usgs.gov/',15,72),
 ('forest','ISFR','https://fsi.nic.in/',525600,17520),
 ('water','CGWB','https://cgwb.gov.in/',525600,8760),
 ('agriculture','DA&FW','https://agriwelfare.gov.in/',525600,8760),
 ('land','ISRO','https://www.sac.gov.in/',525600,17520);
create table pb_jobs(
 id uuid primary key default gen_random_uuid(), provider text not null references pb_sources,
 created_at timestamptz not null default now(), details jsonb not null
);
alter table pb_sources add column success_job uuid references pb_jobs;
create index pb_job_history on pb_jobs(provider,created_at desc);
create table pb_quality_log(id bigint generated always as identity primary key,job uuid references pb_jobs,
 category text not null,affected int not null,created_at timestamptz default now());
create table pb_stations(
 site text primary key, provider text not null references pb_sources, name text not null,state text not null,
 location geography(point,4326) not null, updated_at timestamptz not null default now()
);
create index pb_station_space on pb_stations using gist(location);
create table pb_observations(
 provider text not null references pb_sources,external_key text not null,site text references pb_stations,
 observed_at timestamptz not null,state text not null,location geography(point,4326) not null,
 metric text not null,value double precision not null,unit text not null,
 record jsonb not null, job uuid not null references pb_jobs,updated_at timestamptz default now(),
 primary key(provider,external_key),check(value between -3 and 1000000000),
 check(provider='quake' or value>=0)
);
create index pb_space on pb_observations using gist(location);
create index pb_series on pb_observations(provider,metric,state,observed_at desc);
create index pb_station_series on pb_observations(site,metric,observed_at desc);
create index pb_job_records on pb_observations(job);
create table pb_regional_observations(
 provider text not null references pb_sources,state text not null,period text not null,
 metric text not null,unit text not null,value numeric not null,source_url text not null,
 imported_at timestamptz not null default now(),primary key(provider,state,metric,period)
);
create table pb_organisations(id uuid primary key default gen_random_uuid(), name text unique not null, site text);
create table pb_projects(slug text primary key,organisation uuid references pb_organisations,
 title text not null,location geography(point,4326),record jsonb not null,verified_at timestamptz,updated_at timestamptz default now());
create table pb_insights(slug text primary key,record jsonb not null,published_at timestamptz);
create table pb_alerts(id uuid primary key default gen_random_uuid(),provider text references pb_sources,description text not null,issued_at timestamptz default now(),expires_at timestamptz);
create table pb_submissions(
 id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,
 kind text not null check(kind in ('project','report','volunteer','observation')),body jsonb not null,
 image_path text unique,submitted timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','verified','rejected')), reviewed_at timestamptz,reviewer uuid references auth.users
);
create index pb_private_receipts on pb_submissions(owner,submitted desc);
create index pb_review_queue on pb_submissions(status,submitted);
-- A single constrained review queue supports volunteer registrations, observations, issues and proposals.
do $$ declare r text; begin
 foreach r in array array['pb_sources','pb_stations','pb_observations','pb_jobs','pb_quality_log','pb_regional_observations','pb_submissions','pb_organisations','pb_projects','pb_insights','pb_alerts'] loop
 execute format('alter table public.%I enable row level security',r);
 execute format('revoke all on public.%I from anon, authenticated',r);
 execute format('grant select,insert,update,delete on public.%I to service_role',r);
 end loop;
end $$;
grant select (id,submitted,status,kind,owner) on pb_submissions to authenticated;
create policy pb_my_receipts on pb_submissions for select to authenticated using(owner=(select auth.uid()));
grant select on pb_insights,pb_projects,pb_regional_observations to anon,authenticated;
create policy pb_verified_only on pb_projects for select using(verified_at is not null);
create policy pb_published_only on pb_insights for select using(published_at<=now());
create policy pb_reports_public on pb_regional_observations for select using(true);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('pb-evidence','pb-evidence',false,2097152,array['image/jpeg']);

create function pb_claim(p text) returns boolean language plpgsql set search_path=public as $$
begin
 update pb_sources set last_attempt=clock_timestamp() where id=p and (last_attempt is null or last_attempt<now()-interval '2 minutes');
 return found;
end $$;
create function pb_feed(p text) returns jsonb language sql stable set search_path=public as $$
 select jsonb_build_object('run',s.last_run,'rows',coalesce((
 select jsonb_agg(o.record order by o.observed_at desc) from pb_observations o
 where o.provider=p and ((p='air' and s.latest is not null and o.observed_at>=s.latest-interval '30 days') or
 (p<>'air' and o.job=s.success_job))
 ),'[]'::jsonb)) from pb_sources s where id=p;
$$;
create function pb_apply(p text, execution jsonb, observations jsonb) returns uuid
language plpgsql set search_path=public,extensions as $$
declare jid uuid; rejected int; flagged int;
begin
 if p not in ('air','fire','quake') or (execution->>'provider') is distinct from p then raise exception 'source mismatch';end if;
 insert into pb_jobs(provider,details) values(p,execution) returning id into jid;
 rejected:=coalesce((execution->>'failed')::int,0);
 if rejected>0 then insert into pb_quality_log(job,category,affected) values (jid,'validation or retrieval failure',rejected);end if;
 if not (execution ? 'error') then
 insert into pb_stations(site,provider,name,state,location)
 select distinct on (r->>'site') r->>'site',p,r->>'name',r->>'state',st_setsrid(st_makepoint((r->>'lon')::float,(r->>'lat')::float),4326)::geography
 from jsonb_array_elements(observations) r where r->>'site' is not null order by r->>'site',r->>'at' desc
 on conflict(site) do update set name=excluded.name,location=excluded.location,state=excluded.state,updated_at=now();
 insert into pb_observations(provider,external_key,site,observed_at,state,location,metric,value,unit,record,job)
 select p,r->>'id',r->>'site',(r->>'at')::timestamptz,r->>'state',
 st_setsrid(st_makepoint((r->>'lon')::float,(r->>'lat')::float),4326)::geography,
 r->>'metric',(r->>'value')::float,r->>'unit',r,jid
 from jsonb_array_elements(observations) r
 on conflict(provider,external_key) do update set value=excluded.value,location=excluded.location,
 record=excluded.record,observed_at=excluded.observed_at,site=excluded.site,state=excluded.state,unit=excluded.unit,job=excluded.job,updated_at=now();
 select count(*) into flagged from jsonb_array_elements(observations) r where r ? 'flag';
 if flagged>0 then insert into pb_quality_log(job,category,affected) values(jid,'outlier',flagged);end if;
 end if;
 update pb_sources set last_run=execution,success_job=case when execution ? 'error' then success_job else jid end,last_success=(execution->>'lastSuccess')::timestamptz,latest=(execution->>'latest')::timestamptz where id=p;
 return jid;
end $$;
revoke execute on function pb_claim(text),pb_apply(text,jsonb,jsonb),pb_feed(text) from public,anon,authenticated;
grant execute on function pb_claim(text),pb_apply(text,jsonb,jsonb),pb_feed(text) to service_role;
reset search_path;
