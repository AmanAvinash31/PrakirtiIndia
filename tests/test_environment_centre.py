from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_environment_centre_markup_and_city_selector():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert 'id="envCentreTitle"' in html
    assert 'id="envCity"' in html
    assert "New Delhi" in html and "Mumbai" in html and "Bengaluru" in html


def test_environment_centre_uses_real_public_sources():
    js = (ROOT / "assets/app.js").read_text(encoding="utf-8")
    assert "air-quality-api.open-meteo.com/v1/air-quality" in js
    assert "api.open-meteo.com/v1/forecast" in js
    assert "eonet.gsfc.nasa.gov/api/v3/events" in js


def test_environment_centre_labels_modelled_data_and_handles_failures():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    js = (ROOT / "assets/app.js").read_text(encoding="utf-8")
    assert "AIR QUALITY · MODEL" in html
    assert "not a regulatory station reading" in html
    assert "temporarily unavailable" in js
    assert "No current model timestamp" in js


def test_csp_allows_only_required_new_api_origins():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert "https://air-quality-api.open-meteo.com" in html
    assert "https://api.open-meteo.com" in html
    assert "https://eonet.gsfc.nasa.gov" in html
