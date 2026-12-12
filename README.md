# Prakirti Bharat

An independent, non-partisan platform for everyday environmental action across India.
Static JavaScript frontend, Supabase backend. No framework, no build step.
## Safety rules baked into this build

1. No public figure appears unless it is verified, published and inside its review date.
2. Donations are disabled in code and in copy until the legal entity, payment account
   and tax-exemption approval are confirmed. There is no payment page anywhere.
3. Every form requires explicit consent and links to the privacy policy.
4. Personal data is written only by Edge Functions using the service role, never
   directly from the browser.

## Stack

- Frontend: HTML, CSS, vanilla JavaScript. Supabase JS client loaded from CDN.
- Backend: Supabase Postgres, Row Level Security, Auth (magic link),
  Edge Functions, private Storage.
- Optional tooling: Python CSV import scripts for non-technical editors.

## Files

    index.html                 Single-file router with all public routes
    assets/config.js           Per-environment settings and safety flags
    assets/content.js          Editorial content: issue explainers, FAQ, helplines
    assets/app.js              Router, i18n, data rendering, form handling
    assets/styles.css          Full stylesheet
    admin/                     Role-protected admin panel (noindex)
    supabase/migrations/       One consolidated production schema
    scripts/                   CSV validation and sync to Supabase
    data/                      CSV templates for editors
    tests/                     Validation tests

## First run

1. Create a Supabase project.
2. Run `supabase/migrations/000_production_schema.sql` in the SQL editor.
3. Insert your first admin:
   `insert into public.admin_users (email, role) values ('you@example.org','owner');`
4. Create a private Storage bucket named `report-photos`.
5. Fill `assets/config.js` with your project URL and anon key.
   Leave `DONATIONS_ENABLED` false and the legal fields empty until confirmed.
6. Deploy the static files. GitHub Pages workflow is included.

## Deploying to GitHub Pages
Settings, Pages, Source: GitHub Actions. The included workflow copies
`index.html` into a real folder per route, so deep links return 200 rather
than a 404 shell. Add your custom domain and tick Enforce HTTPS.

The anon key is public by design and protected by Row Level Security.
The service role key belongs only in GitHub Secrets, never in a file.

## Licence

Content is owned by Prakirti Bharat. Photographs may be licensed from third
parties and are not covered by any reuse permission.


## Prakirti Bharat v2 upgrade

This release upgrades the existing lightweight website without changing its core stack.

### What changed
- Refined responsive visual system, homepage and project discovery presentation.
- Project detail dialogs with verification-source links and published project metadata.
- State-based project quick filters and verified-directory counts.
- English/Hindi interface toggle for the translated navigation and key user journeys. Untranslated editorial/legal copy falls back to English; complete translation review is still required before advertising the site as fully bilingual.
- Report follow-up portal. Lookup requires both the public reference and the email address supplied with the report; only status and update time are returned.
- New `report-status` Edge Function.
- Edge Function security hardening: Turnstile fails closed when unconfigured, rate limiting fails closed on RPC errors, IP hashing requires a configured secret, and browser origins are restricted to `ALLOWED_ORIGIN`.
- Role-aware database write policies and triggers. Editors can manage drafts, legal approvers can approve project/event/partner publication, finance approvers can approve impact metrics, and owner/admin retain full content administration.
- Private report-photo bucket provisioning with MIME and size limits.

### Supabase deployment

1. Apply `supabase/migrations/001_security_and_workflow_hardening.sql` after the original `000_production_schema.sql`.
2. Deploy all Edge Functions, including the new `report-status` function.
3. Set Edge Function secrets:
   - `ALLOWED_ORIGIN` — exact production origin, e.g. `https://www.example.org` (no trailing slash).
   - `TURNSTILE_SECRET_KEY` — Cloudflare Turnstile secret key.
   - `IP_SALT` — random secret of at least 24 characters.
   - Existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
4. Set the matching public Turnstile site key and Supabase URL/anon key in `assets/config.js`.
5. Confirm the `report-photos` bucket is private and has the expected 5 MB limit and image MIME allow-list.
6. Test a complete report upload, report submission, status lookup with matching email, and admin status update before launch.

### Important rollout notes
- Existing reports submitted without a reporter email cannot be looked up through the public tracker.
- The public report tracker intentionally does not reveal reporter identity, location, description or photo.
- Hindi translations cover key interface and action labels; remaining editorial and policy content may appear in English until reviewed translations are supplied.
- Donation functionality remains disabled. Do not enable payments or make tax-benefit claims until legal and tax approvals are confirmed.
- Configure real production credentials and secrets; the repository intentionally ships with placeholders.


## V3 redesign

See `CHANGELOG_V3.md` for the design and implementation summary and `PRODUCTION_READINESS.md` for the nine-workstream assessment, deployment sequence and mandatory launch gates. V3 preserves the existing stack and routes. It is a release candidate, not a certification of the live production environment.

## V7 Environmental Intelligence

The `/insights/` route provides a national view of currently published, verified project activity. It reads the existing `public_projects` and `public_impact_metrics` Supabase views. The dashboard intentionally does not present project activity as pollution monitoring or environmental condition data. See `REDESIGN_V7_NOTES.md` for methodology and validation details.


## V8 visual redesign and API roadmap

V8 adds a premium editorial visual layer while retaining the existing static frontend and Supabase backend. See `REDESIGN_V8_NOTES.md` for the design summary and `API_INTEGRATION_ROADMAP.md` for a reviewed shortlist of free environmental data APIs, access requirements, attribution and a staged integration architecture. External APIs are not yet wired into production; each source must pass terms, provenance, schema and QA review before ingestion.
