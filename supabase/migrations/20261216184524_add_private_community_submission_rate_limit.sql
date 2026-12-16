create or replace function public.consume_rate_limit(
  p_key_hash text,
  p_route text,
  p_window_start timestamptz,
  p_limit integer
)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_key_hash is null or length(p_key_hash) < 32
     or p_route is null or length(p_route) > 80
     or p_limit < 1 or p_limit > 1000 then
    raise exception 'Invalid rate-limit arguments';
  end if;

  insert into public.rate_limits (key_hash, route, window_start, request_count)
  values (p_key_hash, p_route, p_window_start, 1)
  on conflict (key_hash, route, window_start)
  do update set request_count = public.rate_limits.request_count + 1
  returning request_count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_rate_limit(text, text, timestamptz, integer) from public, anon, authenticated;
grant select, insert, update on public.rate_limits to service_role;
grant execute on function public.consume_rate_limit(text, text, timestamptz, integer) to service_role;
