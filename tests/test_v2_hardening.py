from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_public_edge_functions_fail_closed_for_missing_turnstile_and_rate_limit():
    util = (ROOT / "supabase/functions/_shared/util.ts").read_text()
    assert "if (!secret) return false" in util
    assert "if (error) return false" in util
    assert "originAllowed" in util


def test_report_tracking_requires_reference_and_email_match():
    endpoint = (ROOT / "supabase/functions/report-status/index.ts").read_text()
    assert ".eq(\"public_reference\", reference)" in endpoint
    assert ".eq(\"reporter_email\", email)" in endpoint
    assert '.select("status,updated_at")' in endpoint


def test_report_photo_bucket_is_private_and_limited():
    migration = (ROOT / "supabase/migrations/001_security_and_workflow_hardening.sql").read_text()
    assert "'report-photos', 'report-photos', false, 5242880" in migration
    assert "image/jpeg" in migration and "image/png" in migration and "image/webp" in migration


def test_admin_workflow_supports_reports_and_volunteers():
    admin_html = (ROOT / "admin/index.html").read_text()
    admin_js = (ROOT / "admin/admin.js").read_text()
    assert 'data-table="environment_reports"' in admin_html
    assert 'data-table="volunteer_registrations"' in admin_html
    assert 'workflow: true' in admin_js


def test_report_tracker_is_present_in_public_action_page():
    html = (ROOT / "index.html").read_text()
    assert 'id="reportTrackForm"' in html
    assert 'id="trackReference"' in html
    assert 'id="trackEmail"' in html


def test_hindi_interface_toggle_has_translations():
    app = (ROOT / "assets/app.js").read_text()
    assert 'hi: {' in app
    assert 'document.documentElement.lang = lang' in app


def test_supabase_functions_url_uses_standard_endpoint():
    config = (ROOT / "assets/config.js").read_text()
    assert 'https://YOUR_PROJECT.supabase.co/functions/v1' in config
