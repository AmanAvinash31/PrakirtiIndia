-- Unified ingestion run lock. Lease expiry recovers abandoned runs.
create table if not exists public.ingestion_run_locks (
  lock_key text primary key,
  owner_token uuid not null,
  acquired_at timestamptz not null default now(),
  locked_until timestamptz not null,
  updated_at timestamptz not null default now()
);
alter table public.ingestion_run_locks enable row level security;
revoke all on table public.ingestion_run_locks from anon, authenticated;
grant all on table public.ingestion_run_locks to service_role;

create or replace function public.acquire_ingestion_run_lock(
  p_lock_key text, p_owner_token uuid, p_lease_seconds integer default 600
) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_acquired boolean := false;
begin
  if p_lock_key is null or length(trim(p_lock_key)) = 0 then raise exception 'lock key is required'; end if;
  if p_lease_seconds < 30 or p_lease_seconds > 1800 then raise exception 'lease seconds must be between 30 and 1800'; end if;
  insert into public.ingestion_run_locks(lock_key, owner_token, acquired_at, locked_until, updated_at)
  values (p_lock_key, p_owner_token, now(), now() + make_interval(secs => p_lease_seconds), now())
  on conflict (lock_key) do update
    set owner_token = excluded.owner_token, acquired_at = now(),
        locked_until = excluded.locked_until, updated_at = now()
    where public.ingestion_run_locks.locked_until <= now()
  returning true into v_acquired;
  return coalesce(v_acquired, false);
end; $$;

create or replace function public.release_ingestion_run_lock(p_lock_key text, p_owner_token uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_deleted integer;
begin
  delete from public.ingestion_run_locks where lock_key = p_lock_key and owner_token = p_owner_token;
  get diagnostics v_deleted = row_count;
  return v_deleted = 1;
end; $$;

revoke all on function public.acquire_ingestion_run_lock(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.release_ingestion_run_lock(text, uuid) from public, anon, authenticated;
grant execute on function public.acquire_ingestion_run_lock(text, uuid, integer) to service_role;
grant execute on function public.release_ingestion_run_lock(text, uuid) to service_role;
