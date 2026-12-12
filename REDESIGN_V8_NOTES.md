# Prakirti Bharat V8 — Premium Editorial Redesign

## Design intent
Move the experience from a basic NGO information site toward a premium environmental editorial and intelligence platform, without changing the product's underlying trust model.

## Visual changes
- Reworked typography hierarchy using Manrope and DM Sans with Hindi support through Hind.
- More confident editorial homepage hero, stronger landscape photography treatment, controlled decorative typography and clearer calls to action.
- Dark forest-green navigation/identity accents, warm paper surfaces, restrained leaf/sand accent palette and deeper contrast.
- Improved spacing, card surfaces, hover states, image treatments, borders and section rhythm.
- Refined India Insights dashboard, KPI panels, state explorer and project discovery surfaces.
- Mobile-specific layouts and reduced-motion handling.

## Preserved
- Existing routes and SPA router.
- Supabase data model, public views, Edge Functions, admin experience and authentication.
- Verification and review-date constraints. No environmental readings or impact numbers are fabricated.
- Existing forms, report tracker, volunteer registration and pledge flows.

## API strategy
`API_INTEGRATION_ROADMAP.md` recommends Open-Meteo, OpenAQ, NASA EONET, NASA FIRMS, GBIF, World Bank Climate Knowledge Portal, data.gov.in and OpenStreetMap/Overpass. These are recommendations only; V8 does not silently introduce external data into the live dashboard. Use scheduled ingestion and source-specific Supabase tables, with provenance and freshness metadata.

## Validation
- Python automated tests: 25 passed.
- JavaScript syntax checks: passed.
- HTML parser: passed.
- Sitemap XML parse: passed.
- Visual browser QA against live Supabase and mobile devices remains a deployment-stage task.
