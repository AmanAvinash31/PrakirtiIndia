from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_leaflet_map_and_layer_controls_exist():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert 'id="indiaEnvMap"' in html
    for layer in ("layerAir", "layerOpenAQ", "layerFirms", "layerGbif"):
        assert f'id="{layer}"' in html


def test_map_uses_real_sources_and_secure_proxy():
    js = (ROOT / "assets/app.js").read_text(encoding="utf-8")
    assert "air-quality-api.open-meteo.com" in js
    assert 'client.functions.invoke("environmental-data"' in js
    assert "api.gbif.org/v1/occurrence/search" in js


def test_secrets_are_server_side():
    fn = (ROOT / "supabase/functions/environmental-data/index.ts").read_text(encoding="utf-8")
    assert 'Deno.env.get("OPENAQ_API_KEY")' in fn
    assert 'Deno.env.get("NASA_FIRMS_MAP_KEY")' in fn
    assert "X-API-Key" in fn
    assert "YOUR_API_KEY" not in fn


def test_docs_disclose_provider_requirements_and_semantics():
    docs = (ROOT / "ENVIRONMENT_INTELLIGENCE_V9.md").read_text(encoding="utf-8")
    assert "OPENAQ_API_KEY" in docs
    assert "NASA_FIRMS_MAP_KEY" in docs
    assert "not station measurements" in docs
    assert "not fire perimeter polygons" in docs
