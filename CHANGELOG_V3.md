# Prakirti Bharat V3 — redesign and release notes

## Design direction
V3 introduces a more editorial, confident environmental-intelligence visual language while retaining the lightweight HTML/CSS/JavaScript + Supabase architecture. It is intentionally not a framework migration or a backend rewrite.

## Included
- Refined typography, forest/leaf palette, spacing, surfaces, buttons, cards, responsive layouts and reduced-motion handling.
- Homepage narrative section explaining the platform's role and publishing principles.
- State/UT project discovery entry point, including a URL deep-link to the existing projects filter.
- Trust and evidence section explaining source attribution, review dates and publication states.
- Existing V2 project discovery, report follow-up, volunteer/pledge flows, admin workflows and Supabase hardening retained.
- Fixed malformed line separators around V3 stylesheet and script references.
- Added V3 regression tests.

## QA performed in this package
- Python test suite: 22 passed.
- Static checks: required files, V3 asset references, state selector/deep-link, trust sections, report whitespace regex, Turnstile fail-closed guard, and public-config secret check.

## Not claimed
This ZIP is not proof of a live production deployment. Real Supabase credentials, SQL migrations, Edge Function deployment/secrets, Turnstile configuration, DNS/HTTPS, legal review, live data verification and end-to-end browser/device tests must be completed in the target environment.
