# Release QA baseline — Prakirti Bharat

Date: 14 December 2026

## Current implementation state
- Main contains the environmental atlas, evidence-led storyboards, India-region event filter, live source-health panel, empty-feed caveats and keyboard-navigation affordances.
- GitHub Actions build on commit `a8c678a9c24850e1d718efc931ec445d72fa4a0c` completed all visible build and Pages-artifact steps successfully.
- Additional copy and accessibility refinements were committed after that run; validate the current main head again before declaring the release build verified.
- A live browser screenshot and interaction audit has not been completed. Do not claim visual parity or 9/10 readiness until it is.

## Desktop / mobile route matrix
Test at 1440×900 and 390×844:
- [ ] Home: hero crop, six signal cards, map tiles/markers, story cards, footer.
- [ ] Insights: six data cards, layer switcher, map popups, analysis, editorial storyboards, source-health panel, tables.
- [ ] Issues: all explainers expand/collapse, keyboard disclosure and focus states.
- [ ] Projects: empty state, search behavior, published listing source links when present.
- [ ] Resources: loading/error/empty states and filters.
- [ ] Take Action: submission-disabled notice is visible; disabled controls cannot be submitted.
- [ ] About: content, FAQ disclosures, contact link.
- [ ] Privacy, terms, volunteer safety and data-request routes.
- [ ] Admin data monitor: authentication boundary and direct route behavior.

## Functional checks
- [ ] No console errors or unhandled promise rejections.
- [ ] No failed same-origin assets, Supabase requests or map tile requests.
- [ ] All map layer controls update marker sets and labels.
- [ ] Popups show the correct source timestamp, value, unit and source link where present.
- [ ] Source-health status is derived from allow-listed operational fields only; no secret or error payload appears in the public UI.
- [ ] Empty data is not rendered as a zero-risk claim.
- [ ] Navigation, disclosures and forms are keyboard-operable; visible focus is clear.
- [ ] Reduced-motion preference is respected.
- [ ] 200% zoom and narrow viewport do not create horizontal page overflow.

## Data integrity checks
- [ ] Confirm modelled AQI is never labeled as CPCB ground measurement.
- [ ] Confirm India natural-event counts and markers use the shared geographic bounds.
- [ ] Confirm OpenAQ parameter units are preserved and are not collapsed into a fabricated AQI.
- [ ] Confirm FIRMS empty results are not represented as zero fire risk.
- [ ] Confirm source-sync freshness is not confused with the observation timestamp.
- [ ] Refresh stale biodiversity observations before publishing trend narratives.
- [ ] Review event source scope and boundary assumptions before describing coverage as national.

## Release gates
- [ ] Latest-main CI build passes.
- [ ] Desktop and mobile screenshots reviewed against approved references.
- [ ] Keyboard/accessibility and route smoke tests pass.
- [ ] Source-health and data-quality caveats verified.
- [ ] Remaining security advisor findings triaged.
- [ ] Production deployment confirmed from the successful GitHub Pages workflow run.

A 9/10 score is a target, not a status label. Only mark this checklist complete with recorded evidence.
