-- Expose only operationally safe source-health fields to public browser roles.
-- The admin monitor and ingestion functions use service_role and retain full access.
revoke all privileges on table public.data_sources from anon, authenticated;

grant select (
  id,
  name,
  category,
  enabled,
  last_status,
  last_success_at,
  sync_frequency_minutes,
  next_sync_at,
  consecutive_failures
) on table public.data_sources to anon, authenticated;
