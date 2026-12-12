# Prakirti Bharat V7 — Environmental Intelligence

V7 adds a dedicated India Insights experience to the existing application.

## What is new
- New `/insights/` route with a premium environmental-intelligence dashboard.
- National overview cards for published projects, represented states and project focus areas.
- State/UT selector that filters the verified project register.
- Project-focus distribution derived from the currently published project records.
- Verified impact metrics panel that displays only sourced, dated metrics.
- Explicit methodology notes distinguishing platform project activity from official environmental monitoring data.
- Navigation and sitemap updated for the new page.

## Data integrity
- The dashboard reads only `public_projects` and `public_impact_metrics`, the existing Supabase public views that restrict records to published and verified data within review validity.
- No pollution readings, state rankings, project totals, impact outcomes or placeholder values have been invented.
- Empty states are displayed when the public views contain no eligible records.
- The India outline is a decorative orientation graphic, not a state-boundary map or geospatial dataset. Exact state-level filtering is performed through the accessible selector.

## Compatibility
- Existing routes, content, admin tools, forms, Supabase functions, migrations and workflows are retained.
- V7 is additive: it adds `assets/v7.css`, dashboard markup and a data-rendering layer in `assets/app.js`.

## Validation
- Automated tests: 25 passed.
- JavaScript syntax check: passed.
- HTML parser and sitemap XML parse: passed.
- Live Supabase data, production hosting, and cross-device browser visual QA still require deployment credentials/environment and a real browser session.
