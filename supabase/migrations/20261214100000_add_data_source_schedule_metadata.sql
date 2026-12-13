alter table public.data_sources
  add column if not exists sync_frequency_minutes integer not null default 180,
  add column if not exists last_success_at timestamptz,
  add column if not exists next_sync_at timestamptz,
  add column if not exists consecutive_failures integer not null default 0;

alter table public.data_sources
  add constraint data_sources_sync_frequency_minutes_check
    check (sync_frequency_minutes >= 180 and sync_frequency_minutes <= 10080),
  add constraint data_sources_consecutive_failures_check
    check (consecutive_failures >= 0);

update public.data_sources
set last_success_at = coalesce(last_success_at, last_synced_at),
    next_sync_at = coalesce(next_sync_at, last_synced_at + make_interval(mins => sync_frequency_minutes))
where last_status = 'success' and last_synced_at is not null;

comment on column public.data_sources.sync_frequency_minutes is 'Minimum interval between successful source syncs; the global environmental scheduler checks every 180 minutes.';
comment on column public.data_sources.last_success_at is 'Timestamp of the most recent successful ingestion run.';
comment on column public.data_sources.next_sync_at is 'Next scheduled eligibility time for this source.';
comment on column public.data_sources.consecutive_failures is 'Consecutive failed or partial ingestion attempts.';
