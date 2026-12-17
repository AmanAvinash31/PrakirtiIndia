-- Secondary indexes applied after the core Prakirti Bharat V2 schema.
create index pb_alerts_provider_idx on public.pb_alerts(provider);
create index pb_projects_organisation_idx on public.pb_projects(organisation);
create index pb_quality_log_job_idx on public.pb_quality_log(job);
create index pb_sources_success_job_idx on public.pb_sources(success_job);
create index pb_stations_provider_idx on public.pb_stations(provider);
create index pb_submissions_reviewer_idx on public.pb_submissions(reviewer);
