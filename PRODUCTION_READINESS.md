# Production readiness and launch checklist

## Release assessment
**Code package status: release candidate. Live production status: not certified.** The automated repository test suite passes, but this environment cannot verify the production Supabase project, custom domain, deployed secrets, real user journeys or legal approvals.

## The nine workstreams

1. **Homepage and storytelling — implemented:** refreshed hero styling plus narrative, local discovery and trust sections.
2. **Unified design system — implemented:** V3 palette, typography, cards, buttons, spacing, responsive and reduced-motion rules.
3. **Navigation and information architecture — retained/refined:** existing route structure and page content are preserved; conduct a manual route-by-route review before launch.
4. **Evidence-led environmental data — existing foundation retained:** source/review/status metadata and suppression of unverified public impact figures remain the governing model. Populate only verified data; do not treat sample CSV rows as live impact.
5. **India/state discovery — implemented at homepage entry point:** state/UT selector forwards to the existing project listing filter. It is a filter, not a geographic map or a claim that every state has projects.
6. **Project discovery and profiles — retained from V2:** existing listing/detail presentation and verification metadata remain in place; test against populated production data.
7. **Reports and volunteer journeys — retained from V2:** report submission/follow-up and volunteer/pledge forms depend on correctly deployed Edge Functions, Turnstile and email/provider setup.
8. **Admin, permissions and security — retained from V2:** apply both SQL migrations in order, deploy every function and verify RLS/role behaviour using separate test accounts. Never expose the service-role key in frontend files.
9. **SEO, accessibility, mobile and release validation — partially implemented:** existing metadata, sitemap, robots, route workflow and responsive styles are retained. Complete keyboard/screen-reader checks, mobile browser checks, broken-link checks, performance review and real deployment smoke tests.

## Deployment sequence

1. Back up the Supabase database and confirm the correct project/environment.
2. Apply `supabase/migrations/000_production_schema.sql`, then `001_security_and_workflow_hardening.sql` in the Supabase SQL editor (or a controlled migration pipeline). Review SQL output for errors.
3. Create the private `report-photos` Storage bucket with the limits and MIME restrictions expected by the migration/functions.
4. Configure Edge Function secrets: `ALLOWED_ORIGIN` (exact production origin, no trailing slash), `TURNSTILE_SECRET_KEY`, `IP_SALT` (random secret, at least 24 characters), `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`.
5. Set the public Supabase URL, anon key and matching Turnstile site key in `assets/config.js`. The anon key is public; the service-role key is not.
6. Deploy all Supabase Edge Functions, including `report-status`.
7. Configure GitHub Pages with the included Actions workflow, set the custom domain and enforce HTTPS. Verify deep links return the expected page instead of a 404.
8. Run the test suite: `python3 -m pip install -r scripts/requirements.txt` then `python3 -m pytest -q`.
9. Run smoke tests with real test accounts: anonymous browsing, project filtering, volunteer consent/submission, report upload/submission, report lookup using matching reference + email, admin status update, editor vs approver permissions, and rejected unauthorised writes.
10. Review privacy policy, terms, volunteer safety, data retention, contact details, accessibility and all environmental claims with the responsible people before public launch.

## Mandatory launch gates

- [ ] Production Supabase URL and anon key configured; no service-role secret in client assets.
- [ ] Both migrations applied successfully and backed up.
- [ ] Edge Functions deployed and secrets set.
- [ ] Turnstile works from the real production origin and fails closed when verification fails.
- [ ] Storage bucket is private and upload restrictions are confirmed.
- [ ] RLS and role permissions tested with owner, editor, approver and anonymous accounts.
- [ ] Real project/event/partner/impact entries have sources, review dates and appropriate approvals.
- [ ] No sample or stale records presented as verified impact.
- [ ] Report and volunteer flows tested end to end.
- [ ] Mobile, keyboard, screen-reader, contrast and reduced-motion checks completed.
- [ ] Custom domain, HTTPS, sitemap, robots and deep links verified.
- [ ] Legal/privacy/consent/volunteer-safety review signed off.
- [ ] Monitoring, incident contact and backup/restore process documented.

## Known constraints
- Donations remain disabled until the legal entity, payment account and applicable tax approvals are confirmed.
- The homepage state explorer is a selector-based entry point; it does not add an interactive India map.
- Full Hindi translation review is still required; untranslated editorial/legal content can fall back to English.
- Existing public report lookup intentionally returns limited status information and requires the reference plus matching reporter email.
- Live data accuracy and operational service levels depend on the organisation's data and operational processes, not only this frontend package.
