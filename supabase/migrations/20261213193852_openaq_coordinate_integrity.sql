-- Require coordinates to be either fully absent or a valid latitude/longitude pair.
-- Existing OpenAQ location and measurement records were checked before applying this migration.
alter table public.openaq_locations
  drop constraint if exists openaq_locations_coordinates_check;
alter table public.openaq_locations
  add constraint openaq_locations_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between -90 and 90
        and longitude between -180 and 180)
  );

alter table public.openaq_measurements
  drop constraint if exists openaq_measurements_coordinates_check;
alter table public.openaq_measurements
  add constraint openaq_measurements_coordinates_check
  check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between -90 and 90
        and longitude between -180 and 180)
  );
