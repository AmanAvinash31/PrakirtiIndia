-- Run the ingestion eligibility check every 15 minutes.
-- environmental-sync enforces each provider's own sync_frequency_minutes gate,
-- so upstream APIs are only fetched when their source is due.
-- A 3-hour cron interval aligned to a 3-hour source cadence can execute a few
-- seconds before last_success_at + 180 minutes and skip every provider.
DO $$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'prakirti-environmental-sync'
  LIMIT 1;

  IF v_job_id IS NULL THEN
    RAISE EXCEPTION 'Cron job prakirti-environmental-sync was not found';
  END IF;

  PERFORM cron.alter_job(v_job_id, schedule => '*/15 * * * *');
END;
$$;
