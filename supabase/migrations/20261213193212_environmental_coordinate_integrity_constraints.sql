-- Enforce valid latitude/longitude pairs for environmental records.
-- Existing rows were checked before this migration; no invalid coordinate pairs were found.
alter table public.air_quality_readings
  add constraint air_quality_readings_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between -90 and 90
        and longitude between -180 and 180)
  );

alter table public.weather_readings
  add constraint weather_readings_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between -90 and 90
        and longitude between -180 and 180)
  );

alter table public.natural_events
  add constraint natural_events_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between -90 and 90
        and longitude between -180 and 180)
  );

alter table public.biodiversity_observations
  add constraint biodiversity_observations_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between -90 and 90
        and longitude between -180 and 180)
  );

alter table public.fire_detections
  add constraint fire_detections_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between -90 and 90
        and longitude between -180 and 180)
  );
