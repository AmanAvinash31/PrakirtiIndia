from pathlib import Path

REQUIRED = [
    "index.html", "404.html", "robots.txt", "sitemap.xml",
    "assets/config.js", "assets/content.js", "assets/app.js", "assets/styles.css",
    "admin/index.html", "admin/admin.css", "admin/admin.js",
    "supabase/migrations/000_production_schema.sql",
    "supabase/functions/newsletter/index.ts",
    "supabase/functions/volunteer/index.ts",
    "supabase/functions/pledge/index.ts",
    "supabase/functions/report/index.ts",
    "supabase/functions/report-upload-url/index.ts",
    "supabase/functions/report-status/index.ts",
    "supabase/migrations/001_security_and_workflow_hardening.sql",
    "scripts/validate_csv.py", "scripts/sync_csv_to_supabase.py",
    "data/impact_metrics.csv", "data/projects.csv", "data/events.csv",
    "data/resources.csv", "data/partners.csv",
]


def test_all_required_files_exist():
    missing = [f for f in REQUIRED if not Path(f).exists()]
    assert missing == []


def test_no_payment_provider_in_public_site():
    html = Path("index.html").read_text(encoding="utf-8").lower()
    for banned in ["razorpay", "stripe", "checkout.js", "80g receipt"]:
        assert banned not in html


def test_donations_disabled_by_default():
    config = Path("assets/config.js").read_text(encoding="utf-8")
    assert "DONATIONS_ENABLED: false" in config
