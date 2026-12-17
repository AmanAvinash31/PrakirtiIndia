# Prakirti Bharat

A local React and TypeScript application for exploring environmental observations in India. It includes the national dashboard, state and district exploration, nine map views, six data stories, six documented initiatives and private participation workflows.

[Open the local site](http://127.0.0.1:5173/) · [Map](http://127.0.0.1:5173/map) · [Feed status](http://127.0.0.1:5173/live-feeds) · [Methods](http://127.0.0.1:5173/about#sources)

## Run locally

Use Node.js 22.13 or later. Development and preview servers bind to loopback. The local mode is intended for a single trusted computer.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

No hosted keys are needed for local mode. The first run opens the dated observations in `public/*.json.gz`. The local API stores refresh results, job history, submissions and private photos in `.data/prakirti.sqlite`. Keep the database, related WAL files and environment files private. The supplied archive excludes them. The SQLite API in Node 22 emits an experimental warning.

- Open the live feeds page to refresh individual sources. The same data appears on the home and map pages. A two-minute cooldown per provider prevents rapid repeat requests.
- Set a long random `PB_ADMIN_TOKEN` in a private `.env.local` file to enable local moderation. Restart the server and open [submission review](http://127.0.0.1:5173/review). The default installation denies moderator access. The local token is separate from hosted accounts.
- Keep receipt codes private. Local status lookup is by random receipt code. Hosted status lookup also checks the signed-in owner.
- New project proposals require human review. Verifying a receipt never publishes the applicant’s private contact details. Publication is an editorial step in `src/catalog.ts`. The site does not send email to project organisers, submit government complaints or process donations.

## How the data moves

1. The Local Vite middleware and the Supabase function both use `shared/ingest.ts`. The collector reads NASA FIRMS NOAA-20 VIIRS South Asia for seven days and the USGS monthly GeoJSON feed. It assigns observations to India using a point-in-polygon check.
2. Air monitoring follows 12 selected CPCB sites across Bengaluru, Chennai, Delhi, Hyderabad, Kolkata and Mumbai. With `OPENAQ_API_KEY` configured on the server, the collector uses OpenAQ v3 location metadata and latest observations. Without a key it uses the public archive, which can lag several days. Initial collection takes the five most recent daily files available per site in the search window. Manual refresh takes the newest file for each site. It retains recent station history.
3. Incoming rows pass checks on time, geography, measurement and units. Deterministic observation keys allow upserts. High concentrations are flagged and missing data stays missing. The operations page reports in-scope distinct rows and rejections. The validation count can include a failed station-level request. The last successful refresh and latest observation are separate fields.
4. The static regional tables in `src/atlas.json` and `src/cultivable.json` preserve report editions. The directory, stories and those tables are released with the frontend. `npm run seed` builds a matching PostgreSQL seed for a fresh installation and skips pre-existing content. Direct database edits to the published catalog do not automatically change the frontend.
5. `npm run collect` runs the upstream collector and replaces bundled public snapshots after successful requests. Review counts, provider attribution and dates before publishing an update. A running local database continues to use its own records. Refresh it from the feed page.

## Integration and deployment

This source package is configured for the connected PrakirtiIndia GitHub Pages site and Supabase project. The V2 `pb_` schema and its supporting indexes have been applied to the connected Supabase project. Existing application tables and ingestion jobs remain preserved during the transition; no destructive cleanup has been performed. Hosted Edge Function deployment, Auth, Storage, scheduled ingestion and full browser verification still require release checks.

1. Compare the target repository, existing tables, storage policies, migrations, functions and schedules first. Reuse existing structures and adapt the `pb_` functions where appropriate. The migration is for a new namespace, not a replacement for a deployed schema. It assumes PostGIS in the public or extensions schema.
2. Test `supabase/migrations/202612160001_prakirti.sql` in a staging branch. Apply `supabase/seed.sql` for published regional and editorial records. Database access to private records is denied by default. Public snapshots are exposed through a restricted function, and contributor sessions can read only their own receipt fields. The evidence bucket is private.
3. Deploy `supabase/functions/ingest` with the shared modules from the repository root. Configure the function secret `SITE_URL` as the exact frontend origin without a trailing slash. Server settings include Supabase’s standard URL and service role secret, optional `OPENAQ_API_KEY` and a private `CRON_SECRET`. Never prefix a secret with VITE_. The function uses a single public route for public reads, checks the refresh origin and database cooldown, validates bearer tokens for private requests and checks server-controlled app metadata for moderators.
4. Configure email sign-in redirects for the contribution pages in Supabase Auth. Set a trusted reviewer’s app metadata role to `moderator` through the administrative interface. Check that a second account cannot read another receipt or open evidence. Private photos are available to moderators through short-lived signed links. Define a retention and deletion policy before accepting public reports.
5. Set the frontend build variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `SITE_URL`. Build with `npm run build`, publish `dist` through GitHub Pages, and confirm all routes. The Pages workflow sets `VITE_BASE_PATH=/PrakirtiIndia/` for the repository URL; set it to `/` if a custom domain is configured. Only the Supabase project URL and publishable (formerly anon) key belong in the frontend bundle. A static deployment without Supabase uses stored snapshots and disables submissions. Set the canonical origin before release.
6. Manually refresh all three providers. Inspect returned observation times, execution rows, inserts and updates. Verify storage, authentication, response sizes and function limits at expected volumes. Before enabling automation, set Vault entries `pb_edge_url` ending in `/functions/v1/ingest` and `pb_cron_secret`. Enable Cron, Vault and pg_net and review `supabase/schedule.sql`. The SQL defines target schedules. No hosted schedule has been installed or verified. Confirm both the cron run and the corresponding edge invocation and database job after at least two cycles. Set the Edge Function secret `SITE_URL` to the browser origin `https://amanavinash31.github.io` (no repository path or trailing slash) before enabling browser refresh or submissions. The frontend build uses the full canonical URL including `/PrakirtiIndia`; the Edge Function CORS setting must use only the origin.

## Tests

```sh
npm test
npm run check:edge
npx playwright install chromium
npm run e2e
```

The browser suite builds the site, starts an isolated preview on port 4179, creates a temporary database and uses live provider endpoints for refresh checks. It needs network access. Keep hosted variables unset during local testing. The database tests run the migration with PostGIS in PGlite and minimal equivalents of Supabase roles and storage tables. This tests SQL and permission behavior independently of the hosted Supabase service.

## Provenance and limits

- [OpenAQ public archive](https://docs.openaq.org/aws/about) and [OpenAQ latest measurements](https://docs.openaq.org/resources/latest) provide concentrations. Site sample means do not estimate population exposure or AQI.
- [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/active_fire/) supplies satellite thermal detections. Ground fires may be absent and several pixels can represent one source. [USGS](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) supplies earthquakes. This is an informational tool with no emergency alerting.
- [ISFR change series](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/187/AU1550_C0eysl.pdf?source=lsapps) and [2023 canopy areas](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2100254&lang=2&reg=48) distinguish net change from deforestation. Vegetation uses tree cover. NDVI and current vegetation condition are not available.
- [CGWB 2025](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2206073&lang=11&reg=6) and [2024](https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2089039&lang=2&reg=48) describe groundwater extraction. [CPCB river stretches](https://sansad.in/getFile/annex/265/AU84_a4MJW4.pdf?source=pqars) are historical reach references. No current lake or point water readings are asserted.
- [ISRO assessment](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2296210&lang=1&reg=6) and [earlier atlas](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1607339&lang=2&reg=48) describe land degradation. [Land Use Statistics](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2298040&lang=1&reg=3) provide the cultivable land series.
- Boundaries derive from [India Maps](https://github.com/udit-001/india-maps-data/tree/2884453). They are simplified, of mixed dates and indicative only. Resolve redistribution rights and replace with a suitable current licensed boundary release before public deployment. Geographic filters are approximate at borders. Project pins are regional references.
- The imagery is thematic and credited in `src/photos.json` and on the About page. The main Munnar photograph is by [Nandhu Kumar](https://unsplash.com/photos/a-landscape-with-trees-and-hills-VJRTZNYNE4E). Review [Unsplash licensing](https://unsplash.com/license) and the applicable provider terms before publication. Project links lead to the organisers’ own records. Recruitment status and volunteering placements are unconfirmed.

## Verification record

Local checks used 31 page routes at 390, 820 and 1280 pixels in Chromium. Additional checks exercise the image carousel, search, filters, layer changes, district drill-down, chart rendering, observation selection, paging, the combined feed, disconnection states and reduced motion. Four local form types were submitted to an isolated database. A password-protected moderator viewed an uploaded photo, verified a report and checked the resulting receipt. The tests also deny unauthorised moderation.

The bundled collection on 16 December 2026 contains 23,040 measurements across pollutants, 9,193 thermal detections and four earthquake records. Their observation windows differ. OpenAQ’s newest archived reading in this snapshot is dated 12 December. The air collector recorded 1,169 rejections across the source files. Data marked unavailable or stale should not be treated as a current environmental assessment. The database seed includes 463 regional measurements, six projects and six stories.

The keyless OpenAQ archive, NASA FIRMS and USGS refresh paths were tested against provider responses. The OpenAQ v3 endpoint required a key. The Edge Function passed a Deno type check. Hosted ingestion, Auth, Storage, Cron and Vercel were not exercised. One automated outbound link check received HTTP 403 from WWF-India’s Rivers and Wetlands page. Its alternate conservation campaign link was available.

Before a public release, verify map redistribution rights, configure a canonical site origin, check upstream reuse conditions and test the full hosted stack. The site currently covers earthquakes only for the natural calamities module. There is no official or experimental combined risk score.
