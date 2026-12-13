# Engineering change log — 14 December 2026

## Sprint: Evidence-led environmental intelligence

### Baseline verified before changes
- Production Supabase project: vwzjbzfqpgzydbgiztmh (ACTIVE_HEALTHY).
- Environmental-sync, environmental-data and data-monitor functions are ACTIVE.
- Live source registry reports success for Open-Meteo, OpenAQ, NASA EONET, NASA FIRMS, GBIF and USGS, with zero consecutive failures at audit time.
- Latest live table counts: 126 modelled air-quality rows; 140 weather rows; 206 natural-event rows; 300 biodiversity rows; 100 OpenAQ locations; 825 sensors; 591 measurements; 0 stored FIRMS detections.
- Latest successful OpenAQ batch covered 20 of 100 locations (batch 3 of 3); it inserted 1,084 combined source records and reported zero failed locations. Coverage rotates across scheduled runs; do not describe this as all 100 locations refreshed simultaneously.
- Latest NASA FIRMS run completed successfully but fetched and inserted zero records. This confirms provider connectivity, not the absence of fires.
- Supabase warning-level issues still include six authenticated-callable SECURITY DEFINER helpers and two extensions in public. These were deliberately not changed without dependency and authorization review.

### Changes in this branch
- Added a live-derived editorial storyboard to the Insights page. It computes the highest modelled US AQI in the returned sample, warmest returned weather snapshot, most frequent stored event category, distinct biodiversity taxa, OpenAQ represented locations/readings and the current FIRMS stored-detection count.
- Added explicit caveats to prevent a sample maximum from being presented as a national ranking, model output from being mistaken for CPCB observations, event counts from becoming risk rankings, or zero stored FIRMS rows from being interpreted as zero fire risk.
- Filtered natural-event counts, map markers and category summaries to the India-region bounding box after the geographic audit identified 200 global EONET records outside the India region.
- Added a dedicated responsive visual system for the story cards and evidence-method note.

### Maker/checker notes
- Maker: source-derived metrics and storyboard UI added in src/App.tsx; dedicated styles appended to src/styles.css.
- Checker: production values were independently queried from Supabase before authoring the dynamic UI.
- Pending: CI build on this branch, visual screenshot comparison at desktop/mobile breakpoints, keyboard/accessibility checks, browser console/network inspection and route smoke tests. No 9/10 quality score or visual sign-off is claimed until those checks pass.

### Backlog
1. Consolidate duplicated CSS selectors (the current stylesheet contains multiple repeated definitions, including navigation, hero, map and signal selectors).
2. Add lockfile and reproducible npm ci builds.
3. Add automated unit/component tests and browser end-to-end tests.
4. Add a proper source-freshness and data-quality panel with public-safe aggregation.
5. Revisit biodiversity feed recency and improve spatial coverage.
6. Review SECURITY DEFINER helper bodies/search_path and move internal helpers out of the exposed schema safely.
7. Add verified fire-feed coverage diagnostics and distinguish valid empty responses from filter/window limitations.
8. Build a proper city/region comparison and time-series narrative only after data completeness and comparable units are established.


## Follow-on: public source-health transparency
- Added a live source-health panel to the Insights page using a read-only, allow-listed query against the existing RLS-protected `data_sources` table.
- The frontend selects only source name/category, enabled state, last status, last successful sync, expected interval, next sync and consecutive failure count. It does not request `last_error`, provider URLs, credentials or sync-log payloads.
- Each source is classified from its last recorded success, configured cadence and failure counter as Healthy, Delayed or Needs attention. The panel explicitly says sync health is not data completeness or observation freshness.
- Production registry audit showed six enabled providers with successful status and zero consecutive failures at the time of the query: Open-Meteo, GBIF, USGS, NASA FIRMS, OpenAQ and NASA EONET. Their configured cadence is 180 minutes.
- This is a frontend-only read path; no new database view, table, policy or secret exposure was introduced.
- Pending verification: latest merged-main GitHub Actions build and deployed Pages status; browser visual/functional review remains outstanding.


## Follow-on: interpretation and accessibility safeguards
- Renamed the homepage fire metric from "Fire Alerts" to "Fire detections" and stated that satellite-feed coverage varies.
- Made the fire storyboard narrative respond to the live query result: an empty result is not described as no risk; a non-empty result is not described as ground verification.
- Reframed the homepage river feature as the issue topic "Water systems", avoiding the appearance of an unverified named programme.
- Standardized Insights timestamps to UTC to match the page's stated convention.
- Added a keyboard skip link, visible focus indicators, accessible mobile-navigation expanded state and explicit controls for issue disclosure panels.
- Latest source files are committed on main. Browser-level screen-reader, keyboard and mobile visual verification remains pending.


## NASA FIRMS validation — deployed and verified
- Confirmed from NASA FIRMS documentation that a valid no-detection response is a header-only CSV. Therefore zero rows can be a legitimate empty result, not necessarily a credential or connectivity failure.
- Hardened the Edge Function to require the expected CSV columns before declaring a request successful. Unexpected HTTP-200 response bodies now fail visibly instead of becoming false empty successes.
- Added sync metadata for sensor, geographic bounding box, one-day query window, validated CSV headers and `empty_result`.
- Deployed `environmental-sync` Edge Function version 15 (ACTIVE; custom cron-secret authentication retained).
- Triggered a controlled production verification. NASA FIRMS returned HTTP-successful valid CSV headers and zero detections for the configured VIIRS_SNPP_NRT India-region one-day query. Sync log 36 records `empty_result=true`, 0 fetched, 0 inserted, status success and zero consecutive failures.
- Restored/retained the configured 180-minute refresh cadence. No inference of zero fire risk is made.


## Interactive modelled AQI history
- Added a city selector and time-series chart to Insights using the existing 200-row bounded Open-Meteo query; the chart plots the selected location's actual timestamped US AQI observations.
- Added live-derived cross-city comparisons using each location's first and last stored observations, with sample counts and explicit modelled-data caveats.
- Production data audit found 14 modelled locations with 9 observations each over the current 24-hour window. In that sample, the largest decrease was Mumbai (-50 US AQI points), the largest increase was Srinagar (+30), and Bengaluru was unchanged (0). These are sample-window changes, not causal conclusions or city rankings.
- The component derives the comparisons from current query data rather than hardcoding the audited values.


## Public data-source registry least-privilege hardening
- Found that the public RLS SELECT policy on `data_sources` allowed anonymous clients to query operational error details and provider metadata even though the Insights UI selected only safe fields.
- Added and applied migration `20261214203000_restrict_public_data_sources_columns.sql`.
- Revoked all table-level privileges from `anon` and `authenticated`; granted column-level SELECT only for the nine fields required by the public source-health panel.
- Verified as the `anon` role that the exact public source-health query succeeds and returns the six enabled source records.
- Verified that anonymous SELECT on `last_error` fails with permission denied, while `service_role` retains table SELECT for Edge Functions and the admin monitor.
- Re-ran Supabase security advisors. The data-source column exposure is addressed; remaining warnings are three intentionally RLS-locked operational tables, two extensions in public, and six authenticated-callable SECURITY DEFINER role helpers requiring a separate least-privilege/RLS dependency review.


## Homepage CSS consolidation and contrast correction
- Parsed the stylesheet's top-level rules and found 15 duplicate root selectors introduced by a later override block.
- Merged the later declarations into their original rule blocks and removed the duplicate blocks. Root-level duplicate selector count is now zero; responsive media-query variants remain intentionally separate.
- Corrected contrast for the white homepage signal strip and white map legend. Previously these white surfaces retained several pale text/icon colors inherited from the older dark-green panels.
- Kept layout values, hover behavior and responsive breakpoints intact while consolidating the cascade.
- Browser screenshot comparison is still required to verify the visual result at desktop and mobile sizes.


## CSS consolidation rollback — build checker caught a parser regression
- The attempted automated merge of 15 duplicate root CSS selectors introduced a malformed declaration. GitHub Actions caught it at PostCSS parsing before artifact upload or Pages deployment.
- The malformed consolidation was reverted to the last known-good stylesheet. The contrast corrections for the white homepage metric strip and map legend were reapplied directly to their original rules.
- The failed build was on commit `65bf466173c79899776866af1d40beda6e50a6c8`; the restoration is now in main at `0a90eaaf86ebb120f006f91baf3473e7d55c49fc`.
- The failed run did not upload a Pages artifact or deploy the broken stylesheet.
- Root-selector consolidation is not complete and remains an open engineering task. A fresh successful build of the restored main commit is still required before release sign-off.


## GBIF biodiversity freshness improvement
- Audit found the GBIF occurrence search endpoint returns results ordered by relevance, not by most recent observation date. The existing unfiltered first page of 300 therefore remained stuck at 14 January 2026.
- Tested the documented `eventDate` range filter against GBIF. The 1–14 December 2026 query returned 115 India coordinate-bearing occurrence records, with newest event date 6 December 2026. A 30-day query returned 13,475 matches but its first 300 were older November records, confirming why the unfiltered/relevance page is unsuitable for a freshness feed.
- Updated `syncGbif` to fetch a rolling 14-day observation window (limit 300), preserve older observations already stored, and log the date window, total matches, returned count, valid-coordinate count, latest observation date, empty-result flag and truncation flag.
- Official GBIF docs describe occurrence search paging and its 300-record page cap: https://techdocs.gbif.org/en/openapi/v1/occurrence
- This source change requires deployment and a production sync before claiming the biodiversity table is refreshed.


## GBIF paging follow-up
- The first v16 production refresh returned 300 of 400 matching records in the rolling 14-day window and correctly marked the result as truncated. The latest observation among that first page was 5 December 2026.
- Added bounded pagination (up to three 300-record pages) so the current 400-record window is fully retrieved without exceeding GBIF's documented page size.
- Metadata now records total matches, actual returned rows, valid-coordinate rows, number of pages requested and whether the bounded cap truncated the query.
- The next controlled run will verify all 400 records, expected newest event date and final biodiversity row count.


## GBIF rolling-window pagination — production verified
- Deployed `environmental-sync` Edge Function version 17 (ACTIVE).
- Controlled sync log: 400 of 400 GBIF records fetched across 2 pages; 400 coordinate-valid records upserted; `truncated=false`; no source errors.
- Live biodiversity table now contains 700 occurrence rows and 416 distinct scientific names. The newest observation is 6 December 2026; 400 rows are in the rolling 14-day observation window.
- Historical rows from the previous feed remain in the table; recent records are added idempotently by GBIF occurrence key.


## Observation freshness in biodiversity storyboards
- The Insights biodiversity card now computes age from the latest GBIF `eventDate` independently of the provider sync timestamp.
- It explicitly distinguishes observation-date freshness from ingestion/sync health, avoiding a "healthy source" label being mistaken for recent field observations.


## Cross-dataset integrity audit
- Live audit found zero missing or invalid coordinates and zero missing observation timestamps in the 126 air-quality, 140 weather, 206 natural-event and 700 biodiversity rows.
- OpenAQ's 591 stored measurements have no missing parameter names, units, values or timestamps, and no negative values; they represent 77 locations and 591 distinct sensors.
- These are row-integrity checks on currently stored samples, not proof of national completeness, measurement accuracy or full provider coverage.
