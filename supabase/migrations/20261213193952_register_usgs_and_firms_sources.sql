-- Register the two additional production environmental feeds.
-- Source ids are stable identifiers used by environmental-sync and data_sync_logs.
insert into public.data_sources (id,name,provider_url,category,enabled,sync_frequency_minutes)
values
 ('usgs_earthquakes','USGS Earthquake Hazards Program','https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson','earthquakes',true,180),
 ('nasa_firms','NASA FIRMS Active Fire Data','https://firms.modaps.eosdis.nasa.gov/','fire',true,180)
on conflict (id) do update set
 name=excluded.name,
 provider_url=excluded.provider_url,
 category=excluded.category,
 updated_at=now();
