create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  public_reference text not null unique default upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 10)),
  requester_email text not null,
  request_type text not null check (request_type in ('access', 'correction', 'deletion')),
  details text not null check (char_length(details) between 20 and 1000),
  consent boolean not null check (consent = true),
  status public.submission_status not null default 'new',
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.privacy_requests enable row level security;
grant insert, select, update on public.privacy_requests to service_role;
grant select, update on public.privacy_requests to authenticated;

create policy privacy_requests_admin_read
  on public.privacy_requests for select to authenticated
  using (public.is_admin());

create policy privacy_requests_status_update
  on public.privacy_requests for update to authenticated
  using (public.can_manage_submissions())
  with check (public.can_manage_submissions());

create index privacy_requests_created_at_idx
  on public.privacy_requests (created_at desc);
create index privacy_requests_status_idx
  on public.privacy_requests (status);

create trigger trg_privacy_requests_updated
  before update on public.privacy_requests
  for each row execute function public.set_updated_at();

create trigger trg_privacy_requests_status_only
  before update on public.privacy_requests
  for each row execute function public.guard_submission_status_only();
