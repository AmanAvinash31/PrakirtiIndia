from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_v7_intelligence_page_and_assets_are_linked():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert 'id="page-insights"' in html
    assert 'data-route="/insights/"' in html
    assert '/assets/v7.css' in html
    assert 'href="/insights/"' in html


def test_intelligence_uses_verified_public_views_and_no_seed_numbers():
    js = (ROOT / "assets/app.js").read_text(encoding="utf-8")
    assert 'selectView("public_projects"' in js
    assert 'selectView("public_impact_metrics"' in js
    assert 'function loadIntelData()' in js
    assert 'No verified impact metrics are currently published.' in js


def test_intelligence_discloses_project_activity_is_not_environmental_monitoring():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert 'not a substitute for official air, water or biodiversity monitoring data' in html
    assert 'A state with no listing may still have substantial environmental activity' in html
