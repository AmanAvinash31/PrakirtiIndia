-- Staging only. Every row here is unpublished and therefore invisible to the public site.
insert into public.impact_metrics (metric_key,label,display_value,published,verified,sort_order)
values ('saplings_planted','Saplings planted','Coming soon',false,false,10)
on conflict (metric_key) do nothing;

insert into public.projects (project_slug,title,issue,state,summary,permission_status,published,verified)
values ('staging-sample-project','Staging sample project','Forests','Karnataka',
        'Staging record. Not for publication.','unknown',false,false)
on conflict (project_slug) do nothing;
