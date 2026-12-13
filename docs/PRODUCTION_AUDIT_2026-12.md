# Prakirti Bharat — production audit and roadmap
**Audit date:** 14 December 2026  
**Repository reviewed:** AmanAvinash31/PrakirtiIndia, main at fad546369d4ab609268a78c26be480f25a5201bc  
**Supabase project:** PrakirtiIndia (ap-south-1), status ACTIVE_HEALTHY

This is a code/database audit based on the repository and live Supabase metadata. It is not a browser visual QA certificate: the deployed site could not be opened in the available browser inspection environment, and no screenshot comparison, real-device test or authenticated admin journey was completed.

## Executive assessment

Prakirti Bharat has a credible environmental-intelligence foundation and a strong editorial direction, but it is not yet a fully operational public environmental service. The biggest gaps are data coverage, incomplete source activation, empty public directories, non-operational action forms, and missing end-to-end verification—not simply the number of APIs.

### Verified production snapshot

| Area | Observed state |
|---|---|
| Supabase project | ACTIVE_HEALTHY, Mumbai region (ap-south-1) |
| Public tables | 24; RLS enabled on all listed public tables |
| Data sources | 4 registry rows: Open-Meteo, NASA EONET, GBIF, OpenAQ |
| Source health | Open-Meteo, EONET and GBIF show successful runs; OpenAQ has no last run |
| Air-quality readings | 126 rows |
| Weather readings | 140 rows |
| Natural events | 200 rows |
| Biodiversity observations | 300 rows |
| Fire detections | 0 rows |
| OpenAQ locations / sensors / measurements | 0 / 0 / 0 rows |
| Projects / resources / community events | 0 / 0 / 0 rows |
| Deployed Edge Functions | environmental-sync v3, environmental-data v1, data-monitor v1 |
| Source-code functions not confirmed deployed | report, report-status, report-upload-url, volunteer, pledge, newsletter |
| Sync cadence | Registry defaults to 180 minutes; global scheduler is on a three-hour cadence |
| Production UI verification | Not completed; deployment success does not prove every map, form or authenticated route works |

Counts are database row counts at audit time, not measures of national coverage, biodiversity abundance, environmental health or total unique locations.

## 1. Website and experience audit

### What is working in the product structure
- Clear navigation across Home, Insights, Issues, Projects, Resources and Take Action.
- A distinct forest/earth visual language, editorial serif headings and a strong photographic homepage hero.
- Insights separates air, weather, natural events, biodiversity and fire data rather than treating them as one score.
- The project and resource directories avoid fabricating records when the database is empty.
- Evidence and limitations are acknowledged in several places.

### High-priority design and UX improvements
1. **Make the experience feel like an intelligence platform, not a brochure.** The homepage should lead with a live India environmental atlas, a small set of clearly sourced indicators, a featured issue and a useful action pathway. The map should be a meaningful interactive workspace with layer controls, a selected-location panel, legend, date range and source/freshness information.
2. **Improve hierarchy and readability.** The current navigation labels are around 10px and the CTA around 9px in the stylesheet; increase interface text to comfortable sizes, establish a consistent type scale and improve contrast for secondary labels.
3. **Consolidate the design system.** The 69KB stylesheet contains repeated selector definitions and successive visual variants (for example, multiple .home-ref-hero and .home-ref-hero-bg blocks). Refactor into tokens and one authoritative component section per page. Do not keep layering overrides.
4. **Give each page a purposeful information architecture.** Insights should be a data workspace; Issues an editorial knowledge hub; Projects a verified opportunity directory; Resources a searchable library; Take Action a working submission and participation journey; About the evidence and governance page.
5. **Replace generic empty states with useful next steps.** Empty project/resource/event directories should show why they are empty, how entries are verified, and how a legitimate organisation can submit a listing.
6. **Make provenance visible at point of use.** Every map marker, metric, chart and table should show whether the value is a station observation, model output, satellite detection or curated event; include source, timestamp, units and limitations.
7. **Treat mobile as a first-class layout.** Use map bottom sheets, horizontally scrollable data tables, large touch targets, sticky filters and a compact navigation pattern.
8. **Add page-specific metadata.** The current HTML uses one static title, description and canonical URL for every route. The canonical currently points at prakirtibharat.org, while the repository deployment workflow is publishing the GitHub Pages project path and no CNAME file is present in the repository. Confirm the intended domain, then set route-specific title, description, canonical and social metadata.
9. **Complete real visual QA.** Capture desktop and mobile screenshots for every route, compare against the approved design direction, and verify keyboard, reduced-motion, contrast, broken images, map tile requests and console/network errors.

### Confirmed front-end issue fixed in this branch
The homepage Leaflet map uses CARTO tiles at *.basemaps.cartocdn.com, but the current Content Security Policy only allowed OpenStreetMap tiles. That policy blocks the homepage map tiles. This branch adds the CARTO tile host and Supabase-hosted project images to img-src. The Insights map already uses an allowed OpenStreetMap tile host. The branch also adds route-specific page titles, descriptions, canonical URLs and social metadata; aligns the default canonical with the currently deployed GitHub Pages URL (until a custom domain is configured); and clarifies that Open-Meteo air-quality values are modelled snapshots rather than official CPCB observations or live station measurements.

## 2. Supabase and data architecture audit

### Strengths
- Public-facing directory views use security_invoker, which is important for preserving underlying RLS checks.
- Environmental datasets have source IDs, timestamps, raw JSON payloads and idempotency constraints on the primary ingestion tables.
- Sync history and per-source schedule metadata are present.
- Sensitive operational tables such as data_sync_logs, environmental_sync_auth and rate_limits have RLS enabled without public policies; that is an intentional locked-down pattern.
- The current public read model is separate from admin content management.

### Changes applied directly to production database
The admin_users table had two permissive SELECT policies: an ALL policy for owners/admins and a SELECT policy for configured admins. This triggered the Supabase multiple-permissive-policies warning. A migration now replaces the overlapping policies with one equivalent SELECT policy and separate INSERT, UPDATE and DELETE policies. The intended access logic is preserved:
- Configured admins who pass can_read_admin_data() can read admin records.
- Owners/admins can read and manage admin records.
- Non-owner/non-admin roles cannot insert, update or delete admin records.

A second production migration adds valid coordinate-pair CHECK constraints to air-quality, weather, natural-event, biodiversity and fire tables. Before applying it, the existing datasets were checked and all five had zero invalid coordinate pairs. The constraints now reject out-of-range latitude/longitude values and half-populated coordinate pairs; the migration was verified in pg_constraint.

The change was applied to production and verified by querying pg_policies. The Supabase warning disappeared from the latest warning-level issue report.

### Remaining database/security work
- Six SECURITY DEFINER helper functions remain callable by authenticated users. These functions are referenced by RLS policies and role checks; do not revoke them blindly. Review their bodies, return values, search_path and direct RPC exposure. A safer longer-term design is to move authorization helpers into a non-exposed schema while granting only the required role execution.
- citext and pg_net are installed in public and are flagged by Supabase. Plan a controlled extension-schema move after checking all dependent objects.
- The repository currently has no npm lockfile and the workflow uses npm install; dependency resolution is therefore not fully reproducible between builds. Add and commit package-lock.json and use npm ci.
- The React package scripts expose build/dev/preview only; no unit, component, accessibility or end-to-end test command is configured.
- The first CI audit found 2 React Router advisories (1 moderate, 1 high), including a high-severity ReDoS advisory affecting React Router versions below 7.18.3 (GHSA-x8j4-g9rr-8j87). This branch pins react-router-dom 7.18.7 and changes CI to fail on high-severity npm audit findings. React Router's official changelog states v7 supports React 18 and Node 20; the current code uses declarative BrowserRouter/Routes APIs. Verify the updated build and smoke-test all routes before release.

- Nine indexes are currently reported unused. Most affected tables are empty or small. Do not drop them solely on this warning; reassess after real query volume and EXPLAIN (ANALYZE, BUFFERS) evidence.
- Keep checking public views for security_invoker and review grants whenever a new view/table is exposed.
- Add automated RLS tests for anon, authenticated viewer, editor, legal approver, finance approver, admin and owner roles.
- Add retention/partitioning strategy only when measurement volume justifies it; avoid premature partitioning.

### Data quality and operational improvements to implement next
- Add explicit data_kind values: observed, modelled, forecast, satellite_detection, curated_event.
- Standardise units and pollutant names; never mix US AQI, India National AQI, European AQI and raw pollutant concentration.
- Store provider timestamp separately from ingestion timestamp and expose data age/freshness.
- Add source-specific quality flags: provisional, estimated, stale, low-confidence, geocoding quality and provider revision.
- Preserve source licence/attribution and provider URL on every normalized record or source relationship.
- Use stable provider external IDs and unique constraints for every ingestible feed; use upserts and bounded batch writes.
- Add dead-letter/retry handling and alert on consecutive failures, missing secrets, unexpected zero-row runs and stale feeds.
- Keep raw payloads for traceability, but restrict access and apply retention limits where payloads can contain personal or sensitive information.
- Publish sanitized latest-value views so the frontend never needs service-role access or provider secrets.
- Add a database backup/restore drill and a tested migration release process.

## 3. API inventory and recommendations

### Already represented in the deployed data pipeline
| API | Purpose | Access | Current status |
|---|---|---|---|
| Open-Meteo Air Quality + Weather | Modelled air-quality and weather snapshots | No key for the public non-commercial tier; attribution required | Sync successful; 126 air and 140 weather rows |
| NASA EONET v3 | Curated open natural events | Public API; no key for basic use | Sync successful; 200 event rows |
| GBIF Occurrence API | Biodiversity occurrence records | Public REST API; use dataset-specific licence and attribution | Sync successful; 300 observation rows |

### High-value integrations to activate
| Priority | API | What it adds | Key / cost notes | Recommendation |
|---|---|---|---|---|
| P1 | OpenAQ v3 | Ground-station observations, sensor and location metadata | Free API key; documented general limit 60 requests/minute and 2,000/hour | Activate the existing schema and source; ingest station, sensor and measurements, preserve units and provider identity |
| P1 | NASA FIRMS | Satellite active-fire detections | Free MAP_KEY required; published limit 5,000 transactions per 10-minute window | Activate server-side; persist detections and label them satellite hotspots, not confirmed fires |
| P1 | IMD public APIs | City forecasts, district nowcasts, rainfall and district warnings | Official API documentation exists; terms/contact conditions must be confirmed with IMD before production use | Highest-value India-specific weather and hazard feed |
| P1 | data.gov.in | Official India environment, forest, water and other government datasets | Free registration/API key; terms and update cadence vary by dataset | Select individual datasets only after licence, update and schema review |
| P2 | GDACS | Multi-hazard disaster events and alert levels | Public API/feed; attribution required | Add disaster context alongside EONET, deduplicating by event identity |
| P2 | ISRO VEDAS | Vegetation, crop, fire and hydrological geospatial products | ISRO states VEDAS services are free; programmatic endpoint and reuse terms vary by service | Use for India-specific remote-sensing layers after service-level access review |
| P2 | NASA GIBS | Satellite imagery and map layers | Public imagery services; review product-specific metadata and usage | Add optional satellite context layers to the map |
| P2 | India-WRIS / NWIC | Reservoir, river basin, groundwater and water-resource information | Public portal; API/download availability and reuse terms need verification | Important gap for the water intelligence section |
| P2 | World Bank Climate Change Knowledge Portal | Climate projections and historical climate context | Public data access; dataset attribution/terms apply | Use for long-term climate-risk explainers, not live weather |
| P2 | OpenStreetMap / Overpass | Parks, water bodies, mapped places and map context | ODbL; public Overpass instances have usage policies | Cache responsibly; do not use as a high-frequency live data source |

### Official documentation and evidence links
- OpenAQ API keys: https://docs.openaq.org/using-the-api/api-key
- OpenAQ rate limits: https://docs.openaq.org/using-the-api/rate-limits
- NASA FIRMS key: https://firms.modaps.eosdis.nasa.gov/api/map_key
- NASA FIRMS API usage: https://firms.modaps.eosdis.nasa.gov/content/academy/data_api/firms_api_use.html
- GBIF API: https://techdocs.gbif.org/en/openapi/
- IMD API documentation: https://mausam.imd.gov.in/Forecast/marquee_data/API_doc.pdf
- Government of India Open Data Platform: https://data.gov.in/
- ISRO VEDAS services: https://www.isro.gov.in/VedasServices.html
- GDACS API quick start: https://www.gdacs.org/Documents/2025/GDACS_API_quickstart_v2.pdf
- USGS FEWS geospatial APIs: https://earlywarning.usgs.gov/fews/api/

A free API is not necessarily unlimited, commercially reusable or covered by one blanket licence. Confirm terms per dataset and show attribution in the UI. For IMD, an official RTI response states its APIs are free for non-commercial use; the current API documentation also directs organisations to contact IMD about terms. Obtain written confirmation before relying on it for a public-facing service.

## 4. Recommended production architecture

1. **Scheduler:** Supabase Cron invokes a single orchestrator on a predictable schedule. Each source has an independent due time, timeout, retry/backoff policy and enabled flag.
2. **Provider adapters:** One adapter per provider; validate response shape, units, timestamps and coordinates before writing.
3. **Raw landing:** Keep source payload metadata and payload hash for traceability, with retention and access controls.
4. **Normalized tables:** Store air observations, weather observations/forecasts, natural events, satellite fire detections, biodiversity occurrences, water indicators and climate indicators separately.
5. **Idempotent writes:** Unique provider/external identity constraints; upsert in bounded batches.
6. **Quality layer:** Validate ranges, coordinate bounds, timestamp age, duplicate IDs, missing units and impossible values. Flag rather than silently discard ambiguous records.
7. **Read model:** Publish security_invoker views for latest readings, time series, map points, source freshness and aggregated city/state summaries.
8. **Frontend:** Read only from Supabase public views. Display source, data type, time, units, confidence and freshness beside every result.
9. **Monitoring:** Source health dashboard, stale-data warnings, run history, failure alerts, row-count anomaly alerts and an incident log.
10. **Admin and editorial workflows:** Separate data operations from content publishing and from public submissions.

## 5. Release blockers and launch gates

- [ ] Confirm canonical production domain; configure CNAME/HTTPS or update canonical metadata to the actual GitHub Pages domain.
- [ ] Complete route-by-route desktop and mobile screenshot QA.
- [ ] Test homepage CARTO and Insights OpenStreetMap tile loading under CSP.
- [ ] Activate OpenAQ key and verify actual station/sensor/measurement ingestion.
- [ ] Configure NASA FIRMS MAP_KEY and persist fire detections; verify confidence and timestamp mapping.
- [ ] Decide whether IMD/CPCB/data.gov.in feeds are in scope and obtain required access/terms confirmation.
- [ ] Populate Projects, Resources and Events with real, reviewed records—or keep clear honest empty states.
- [ ] Deploy and test volunteer, pledge, report, report-status, upload and newsletter functions only after required secrets, private Storage bucket, Turnstile widget and consent flow are configured.
- [ ] Create the Supabase Auth account matching the existing active admin_users record; test admin dashboard with a real administrator.
- [ ] Review six SECURITY DEFINER helpers and extension schema warnings.
- [ ] Verify email delivery, rate limits, abuse protection, backup/restore and incident contact.
- [ ] Complete privacy, retention, accessibility and legal review.

## 6. Implementation sequence

**Phase 1 — Reliability and security**
- CSP map tile fix (included in this branch).
- Consolidated admin_users policies (applied to production and included as a migration).
- Verify admin authentication, Edge Function secrets, deployment state and form availability.
- Confirm canonical domain and route metadata.

**Phase 2 — Data coverage**
- Activate OpenAQ and NASA FIRMS end-to-end.
- Add IMD warnings/rainfall and curated official CPCB/data.gov.in sources.
- Add water-resource datasets and GDACS alerts.
- Introduce quality flags and public freshness views.

**Phase 3 — Product redesign**
- Refactor the 69KB stylesheet into a single tokenised design system.
- Rebuild the homepage as a map-led environmental intelligence dashboard.
- Upgrade Insights into a filterable atlas with layer controls and data detail panels.
- Redesign each inner page around its own user journey.
- Complete mobile, accessibility and performance work.

**Phase 4 — Production validation**
- Automated build, type checks, dependency audit and RLS tests.
- Desktop/mobile visual regression screenshots and real-user journey tests.
- Verify every API source, scheduler, database write, public view and admin operation.
- Publish only after all mandatory launch gates are passed.

## Important limitation

This branch fixes a confirmed map security-policy issue and records the production audit. It does not claim that the full visual redesign, unconfigured API activations, submission workflows or legal approvals are complete. Those require separate implementation and real end-to-end validation.


## Follow-on implementation (14 December 2026)

- The Insights page now has a multi-layer India environmental atlas for modelled air quality, OpenAQ ground-monitor measurements, weather, natural events, biodiversity and satellite fire detections. Each layer has its own units, timestamp, source link and empty-state explanation.
- The homepage pulse includes OpenAQ ground-monitor coverage separately from modelled air-quality estimates.
- The `environmental-sync` Edge Function was deployed to production as version 4. It now includes a keyless USGS Earthquake GeoJSON feed filtered to an India-region bounding box and stores those events in `natural_events`.
- The OpenAQ coordinate constraints were tightened in production after verifying there were zero existing invalid coordinate pairs. Both location and measurement tables now reject half-populated and out-of-range coordinates.
- Detailed provider credentials, rate limits, attribution, API candidates and verification steps are documented in [API activation and ingestion](./API_ACTIVATION_AND_INGESTION.md).
- The OpenAQ and NASA FIRMS source integrations still require user-owned provider keys in Supabase secrets. Their code is present, but the source tables remain empty until those keys are configured and a successful scheduled sync is verified.
- This change has passed the first React build and npm audit run. The follow-up migration filename is running through CI separately. Browser visual comparison, keyboard QA, mobile-device QA and authenticated admin testing are still outstanding.
