create table if not exists public.data_sources (
  id text primary key, name text not null, provider_url text, category text not null,
  enabled boolean not null default true, last_synced_at timestamptz, last_status text,
  last_error text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.data_sync_logs (
  id bigint generated always as identity primary key, source_id text not null references public.data_sources(id),
  started_at timestamptz not null default now(), completed_at timestamptz,
  status text not null default 'running' check (status in ('running','success','partial','failed')),
  records_fetched integer not null default 0, records_inserted integer not null default 0,
  error_message text, metadata jsonb not null default '{}'::jsonb
);
create table if not exists public.air_quality_readings (
  id bigint generated always as identity primary key, source_id text not null default 'open_meteo',
  location_id text not null, location_name text not null, country_code text not null default 'IN',
  latitude double precision not null, longitude double precision not null, observed_at timestamptz not null,
  european_aqi numeric, us_aqi numeric, pm2_5 numeric, pm10 numeric, carbon_monoxide numeric,
  nitrogen_dioxide numeric, sulphur_dioxide numeric, ozone numeric, created_at timestamptz not null default now(),
  unique (source_id, location_id, observed_at)
);
create table if not exists public.weather_readings (
  id bigint generated always as identity primary key, source_id text not null default 'open_meteo',
  location_id text not null, location_name text not null, country_code text not null default 'IN',
  latitude double precision not null, longitude double precision not null, observed_at timestamptz not null,
  temperature_c numeric, relative_humidity_pct numeric, apparent_temperature_c numeric,
  precipitation_mm numeric, wind_speed_kmh numeric, wind_direction_deg numeric, weather_code integer,
  created_at timestamptz not null default now(), unique (source_id, location_id, observed_at)
);
create table if not exists public.fire_detections (
  id bigint generated always as identity primary key, source_id text not null default 'nasa_firms',
  external_id text not null, latitude double precision not null, longitude double precision not null,
  detected_at timestamptz not null, confidence text, brightness numeric, satellite text,
  instrument text, frp numeric, country_code text, raw_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), unique (source_id, external_id)
);
create table if not exists public.natural_events (
  id bigint generated always as identity primary key, source_id text not null default 'nasa_eonet',
  external_id text not null, title text not null, category text, description text, event_status text,
  event_date timestamptz, latitude double precision, longitude double precision, source_url text,
  raw_data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(),
  unique (source_id, external_id)
);
create table if not exists public.biodiversity_observations (
  id bigint generated always as identity primary key, source_id text not null default 'gbif',
  external_id text not null, scientific_name text, common_name text, kingdom text, taxon_rank text,
  observed_at timestamptz, latitude double precision not null, longitude double precision not null,
  locality text, basis_of_record text, source_url text, raw_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), unique (source_id, external_id)
);
create index if not exists air_quality_location_time_idx on public.air_quality_readings (location_id, observed_at desc);
create index if not exists weather_location_time_idx on public.weather_readings (location_id, observed_at desc);
create index if not exists fire_detected_at_idx on public.fire_detections (detected_at desc);
create index if not exists fire_geo_idx on public.fire_detections (latitude, longitude);
create index if not exists natural_events_date_idx on public.natural_events (event_date desc);
create index if not exists biodiversity_observed_at_idx on public.biodiversity_observations (observed_at desc);
create index if not exists biodiversity_geo_idx on public.biodiversity_observations (latitude, longitude);
create index if not exists data_sync_logs_source_started_idx on public.data_sync_logs (source_id, started_at desc);
alter table public.data_sources enable row level security;
alter table public.data_sync_logs enable row level security;
alter table public.air_quality_readings enable row level security;
alter table public.weather_readings enable row level security;
alter table public.fire_detections enable row level security;
alter table public.natural_events enable row level security;
alter table public.biodiversity_observations enable row level security;
create policy "Public can read environmental sources" on public.data_sources for select to anon, authenticated using (true);
create policy "Public can read air quality" on public.air_quality_readings for select to anon, authenticated using (true);
create policy "Public can read weather" on public.weather_readings for select to anon, authenticated using (true);
create policy "Public can read fire detections" on public.fire_detections for select to anon, authenticated using (true);
create policy "Public can read natural events" on public.natural_events for select to anon, authenticated using (true);
create policy "Public can read biodiversity observations" on public.biodiversity_observations for select to anon, authenticated using (true);
revoke all on public.data_sync_logs from anon, authenticated;
grant select on public.data_sources, public.air_quality_readings, public.weather_readings, public.fire_detections, public.natural_events, public.biodiversity_observations to anon, authenticated;
grant all on public.data_sources, public.data_sync_logs, public.air_quality_readings, public.weather_readings, public.fire_detections, public.natural_events, public.biodiversity_observations to service_role;
grant usage, select on all sequences in schema public to service_role;
create or replace view public.public_current_air_quality with (security_invoker = true) as
select distinct on (location_id) * from public.air_quality_readings order by location_id, observed_at desc;
create or replace view public.public_current_weather with (security_invoker = true) as
select distinct on (location_id) * from public.weather_readings order by location_id, observed_at desc;
grant select on public.public_current_air_quality, public.public_current_weather to anon, authenticated;
