-- One-time cleanup after the first CPCB/NWDP CSV parser validation.
-- Data Acquisition Time is the source's dd-mm-yyyy timestamp column.
update public.water_quality_observations
set sampled_at = to_date(split_part(raw_record->>'Data Acquisition Time', ' ', 1), 'DD-MM-YYYY')
where sampled_at is null
  and raw_record ? 'Data Acquisition Time'
  and coalesce(raw_record->>'Data Acquisition Time', '') ~ '^\\d{2}-\\d{2}-\\d{4}';

-- Remove descriptive source metadata that an early parser revision treated as measurements.
delete from public.water_quality_observations
where parameter_name in (
  'SlNo','Subtributary','Data Acquisition Time','Agency','Tributary',
  'SubSubtributary','Local River','State LGD Code','District LGD Code'
);

update public.water_quality_observations
set waterbody_name = null
where waterbody_name = '-';
