# Prakirti Bharat v2 — Release notes

## Experience and discovery
- Refined responsive design tokens, typography, navigation, hero, cards, and mobile layouts.
- Added a project discovery panel with state quick-filters and a verified-listing count.
- Added project detail dialogs with partner, progress, budget (when supplied), and verification source.
- Impact metrics now show source attribution and source date when available.
- Added a report follow-up form using the public reference and the submitting email.

## Admin and operations
- Added issue-report and volunteer-registration tabs to the admin console.
- Operational tabs allow status-only updates; personal submission data is read-only in those workflows.
- Existing content editing remains in place, with database-side role enforcement.

## Security and backend
- Added migration `001_security_and_workflow_hardening.sql`.
- Added the `report-status` Edge Function.
- Turnstile and rate limiting fail closed.
- IP hashing requires a configured `IP_SALT`.
- Browser-origin allow-list is controlled by `ALLOWED_ORIGIN`.
- Report photos are stored in a private bucket with MIME and size restrictions.
- Added role-aware publishing and operational status-update controls.

## Language and quality
- Added Hindi translations for core navigation and key action journeys; untranslated content falls back to English.
- Corrected the Supabase Edge Functions URL format in the public config template.
- Added regression tests for the new security and workflow features.

## Verification performed
- Python tests: 16 passed.
- Node syntax checks: `assets/app.js` and `admin/admin.js` passed.

## Deployment requirements
This ZIP contains placeholders, not production credentials. Apply migration 001, deploy all Edge Functions (including `report-status`), and configure Supabase and Cloudflare Turnstile secrets as described in `README.md` before enabling public submissions.
