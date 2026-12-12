-- OpenAQ v3 normalized station, sensor and measurement storage.
create table if not exists public.openaq_locations (
  id bigint generated always as identity primary key,
  external_id bigint not null unique,
  name text not null,
  locality text,
  locality_type text,
  country_code text not null default 'IN',
  timezone text,
  provider_name text,
  owner_name text,
  latitude double precision,
  longitude double precision,
  is_mobile boolean not null default false,
  is_monitor boolean not null default true,
  first_seen_at timestamptz,
  last_seen_at timestamptz,
  source_url text,
  raw_data jsonb not null default '{}'::jsonb,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint openaq_locations_coordinates_check check (
    (latitude is null and longitude is null) or
    (latitude between -90 and 90 and longitude between -180 and 180)
  )
);

create table if not exists public.openaq_sensors (
  id bigint generated always as identity primary key,
  external_id bigint not null unique,
  location_external_id bigint not null references public.openaq_locations(external_id) on delete cascade,
  name text,
  parameter_name text not null,
  parameter_display_name text,
  parameter_units text,
  parameter_description text,
  manufacturer_name text,
  model_name text,
  serial_number text,
  is_mobile boolean not null default false,
  raw_data jsonb not null default '{}'::jsonb,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.openaq_measurements (
  id bigint generated always as identity primary key,
  sensor_external_id bigint not null references public.openaq_sensors(external_id) on delete cascade,
  location_external_id bigint not null references public.openaq_locations(external_id) on delete cascade,
  parameter_name text not null,
  parameter_units text,
  value numeric not null,
  observed_at timestamptz not null,
  latitude double precision,
  longitude double precision,
  source_url text,
  raw_data jsonb not null default '{}'::jsonb,
  ingested_at timestamptz not null default now(),
  constraint openaq_measurements_unique unique (sensor_external_id, observed_at),
  constraint openaq_measurements_coordinates_check check (
    (latitude is null and longitude is null) or
    (latitude between -90 and 90 and longitude between -180 and 180)
  )
);

create index if not exists openaq_locations_country_idx
  on public.openaq_locations (country_code, locality);
create index if not exists openaq_locations_geo_idx
  on public.openaq_locations (latitude, longitude);
create index if not exists openaq_sensors_location_idx
  on public.openaq_sensors (location_external_id, parameter_name);
create index if not exists openaq_measurements_sensor_time_idx
  on public.openaq_measurements (sensor_external_id, observed_at desc);
create index if not exists openaq_measurements_location_time_idx
  on public.openaq_measurements (location_external_id, observed_at desc);
create index if not exists openaq_measurements_parameter_time_idx
  on public.openaq_measurements (parameter_name, observed_at desc);

alter table public.openaq_locations enable row level security;
alter table public.openaq_sensors enable row level security;
alter table public.openaq_measurements enable row level security;

drop policy if exists "Public can read OpenAQ locations" on public.openaq_locations;
create policy "Public can read OpenAQ locations"
  on public.openaq_locations for select to anon, authenticated using (true);
drop policy if exists "Public can read OpenAQ sensors" on public.openaq_sensors;
create policy "Public can read OpenAQ sensors"
  on public.openaq_sensors for select to anon, authenticated using (true);
drop policy if exists "Public can read OpenAQ measurements" on public.openaq_measurements;
create policy "Public can read OpenAQ measurements"
  on public.openaq_measurements for select to anon, authenticated using (true);

grant select on public.openaq_locations, public.openaq_sensors, public.openaq_measurements to anon, authenticated;
grant all on public.openaq_locations, public.openaq_sensors, public.openaq_measurements to service_role;
grant usage, select on sequence public.openaq_locations_id_seq, public.openaq_sensors_id_seq, public.openaq_measurements_id_seq to service_role;

insert into public.data_sources (id, name, provider_url, category, enabled)
values ('openaq', 'OpenAQ Global Air Quality Monitoring Network', 'https://api.openaq.org/v3', 'ground_air_quality', true)
on conflict (id) do update set
  name = excluded.name,
  provider_url = excluded.provider_url,
  category = excluded.category,
  enabled = true,
  updated_at = now();

create or replace view public.public_openaq_latest_measurements
with (security_invoker = true) as
select distinct on (m.sensor_external_id)
  m.id, m.sensor_external_id, m.location_external_id,
  l.name as location_name, l.locality, l.country_code,
  coalesce(m.latitude, l.latitude) as latitude,
  coalesce(m.longitude, l.longitude) as longitude,
  m.parameter_name, m.parameter_units, m.value, m.observed_at,
  m.source_url
from public.openaq_measurements m
join public.openaq_locations l
  on l.external_id = m.location_external_id
order by m.sensor_external_id, m.observed_at desc;

grant select on public.public_openaq_latest_measurements to anon, authenticated;
