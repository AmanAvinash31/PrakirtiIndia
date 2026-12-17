create or replace view public.public_data_source_status
with (security_barrier = true)
as
select
  ds.id,
  ds.name,
  ds.provider_url,
  ds.category,
  ds.enabled,
  ds.last_synced_at,
  ds.last_status,
  ds.sync_frequency_minutes,
  ds.last_success_at,
  ds.next_sync_at,
  ds.consecutive_failures,
  latest.started_at as last_run_started_at,
  latest.completed_at as last_run_completed_at,
  latest.status as last_run_status,
  latest.records_fetched as last_run_records_fetched,
  coalesce(
    nullif(latest.metadata #>> '{write_accounting,rows_submitted}', '')::integer,
    latest.records_inserted,
    0
  ) as last_run_rows_submitted
from public.data_sources ds
left join lateral (
  select l.started_at, l.completed_at, l.status, l.records_fetched, l.records_inserted, l.metadata
  from public.data_sync_logs l
  where l.source_id = ds.id
  order by l.started_at desc
  limit 1
) latest on true
where ds.enabled = true;

revoke all on public.public_data_source_status from public, anon, authenticated;
grant select on public.public_data_source_status to anon, authenticated;
comment on view public.public_data_source_status is
  'Sanitized public source registry and latest run status. Excludes internal errors, credentials and raw ingestion metadata.';
