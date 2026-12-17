-- Optional, run only after deploying the Edge Function and testing manual ingestion.
-- Enable Supabase Cron, Vault and pg_net first. Store pb_edge_url (ending in /ingest)
-- and pb_cron_secret in Vault. The latter must match the function secret CRON_SECRET.
do $$
declare provider text; spec text;
begin
 if (select count(*) from vault.decrypted_secrets where name in ('pb_edge_url','pb_cron_secret'))<>2 then raise exception 'Missing scheduled ingestion secrets';end if;
 for provider,spec in select * from (values('air','7 * * * *'),('fire','4,34 * * * *'),('quake','1,16,31,46 * * * *')) j(p,s) loop
 perform cron.schedule('pb-'||provider,spec,format($job$
 select net.http_post(url:=(select decrypted_secret from vault.decrypted_secrets where name='pb_edge_url')||'/feed/'||%L,
 headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='pb_cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=90000);
 $job$,provider));
 end loop;
end $$;
