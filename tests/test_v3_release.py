from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_v3_design_assets_are_linked():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert '/assets/v3.css' in html
    assert '/assets/v3.js' in html


def test_state_explorer_is_accessible_and_functional():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    js = (ROOT / "assets/v3.js").read_text(encoding="utf-8")
    assert 'id="v3StateSelect"' in html
    assert 'id="v3ExploreState"' in html
    assert 'window.location.assign(target)' in js


def test_homepage_trust_and_state_sections_exist():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert 'id="v3-intro-title"' in html
    assert 'id="v3-explorer-title"' in html
    assert 'id="v3-trust-title"' in html


def test_report_functions_use_correct_whitespace_regex():
    for name in ("report/index.ts", "report-status/index.ts"):
        source = (ROOT / "supabase/functions" / name).read_text(encoding="utf-8")
        assert r"\\s" not in source
        assert r"\s" in source


def test_turnstile_fails_closed_on_network_errors():
    source = (ROOT / "supabase/functions/_shared/util.ts").read_text(encoding="utf-8")
    assert "AbortSignal.timeout(8000)" in source
    assert "return false;" in source


def test_no_service_role_key_in_public_config():
    source = (ROOT / "assets/config.js").read_text(encoding="utf-8")
    assert "SERVICE_ROLE" not in source
