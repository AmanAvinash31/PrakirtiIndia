# Prakirti Bharat

India's environmental intelligence, awareness and action platform.

## Repository reset

The legacy frontend has been removed from the active `main` branch to make room for the new Prakirti Bharat application source. Its prior state remains available in Git history and in the protected archive branch:

`archive/pre-clean-reset-2026-12-18`

## Preserved infrastructure

- GitHub Actions workflows for Pages deployment, checks, and source-archive extraction.
- Existing Supabase functions, migrations, and seed files.
- Environment example and Git ignore configuration.

## Install the new application

Upload the prepared `Prakirti-Bharat-Connected.zip` archive to the repository root and commit it to `main`. The `unpack-source.yml` workflow will extract the application source while preserving the Supabase directory and repository history.

## Supabase

The existing Supabase project and database objects are intentionally not deleted by this repository cleanup. Database retirement is a separate, staged operation and must wait until the replacement application and ingestion pipeline are verified.
