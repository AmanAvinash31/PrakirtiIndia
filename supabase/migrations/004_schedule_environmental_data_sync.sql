create extension if not exists pg_net;
create table if not exists public.environmental_sync_auth (
  token_hash text primary key, active boolean not null default true, created_at timestamptz not null default now()
);
alter table public.environmental_sync_auth enable row level security;
revoke all on public.environmental_sync_auth from anon, authenticated;
grant select, insert, update, delete on public.environmental_sync_auth to service_role;
do $$
declare token_value text;
begin
  if not exists (select 1 from vault.decrypted_secrets where name='environmental_sync_cron_token') then
    token_value := encode(extensions.gen_random_bytes(32),'hex');
    perform vault.create_secret(token_value,'environmental_sync_cron_token','Private token used only by the scheduled environmental-sync job');
    insert into public.environmental_sync_auth(token_hash)
    values (encode(extensions.digest(token_value,'sha256'),'hex')) on conflict (token_hash) do nothing;
  end if;
end $$;
select cron.schedule(
  'prakirti-environmental-sync','15 */3 * * *',
  $job$
  select net.http_post(
    url := 'https://vwzjbzfqpgzydbgiztmh.supabase.co/functions/v1/environmental-sync',
    headers := jsonb_build_object('Content-Type','application/json',
      'apikey','sb_publishable_0qqdFqFXaEvN3zI1UejAFg_Rmo7k4HL',
      'x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='environmental_sync_cron_token')),
    body := jsonb_build_object('trigger','cron'), timeout_milliseconds := 120000
  );
  $job$
);
