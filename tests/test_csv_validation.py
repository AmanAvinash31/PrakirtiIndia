from scripts.validate_csv import validate_rows


def test_published_metric_requires_source_and_verifier():
    rows = [{
        "metric_key": "saplings_planted", "label": "Saplings planted",
        "display_value": "1.2 lakh", "verified": "TRUE", "published": "TRUE",
        "source_name": "", "source_url": "", "source_date": "",
        "verified_by": "", "verified_at": "", "review_due": ""
    }]
    errors = validate_rows("impact_metrics", rows)
    assert any("missing source_name" in e for e in errors)
    assert any("missing verified_by" in e for e in errors)
    assert any("missing review_due" in e for e in errors)


def test_published_project_requires_approved_permission():
    rows = [{
        "project_slug": "x", "title": "X", "issue": "Forests", "state": "Karnataka",
        "summary": "Verified test project.", "permission_status": "pending",
        "verified": "TRUE", "published": "TRUE",
        "source_name": "Field report", "source_url": "https://example.org/r",
        "source_date": "2026-12-01", "verified_by": "editor@example.org",
        "verified_at": "2026-12-02T10:00:00Z", "review_due": "2027-01-31"
    }]
    errors = validate_rows("projects", rows)
    assert any("permission_status must be approved" in e for e in errors)


def test_unpublished_draft_is_allowed_to_be_incomplete():
    rows = [{
        "project_slug": "draft", "title": "Draft", "issue": "Water", "state": "Tamil Nadu",
        "summary": "Draft only.", "permission_status": "unknown",
        "verified": "FALSE", "published": "FALSE"
    }]
    assert validate_rows("projects", rows) == []


def test_duplicate_slug_is_rejected():
    base = {
        "project_slug": "same", "title": "A", "issue": "Water", "state": "Goa",
        "summary": "Draft.", "permission_status": "unknown",
        "verified": "FALSE", "published": "FALSE"
    }
    errors = validate_rows("projects", [dict(base), dict(base)])
    assert any("duplicate project_slug" in e for e in errors)


def test_bad_date_format_is_rejected():
    rows = [{
        "event_slug": "e", "title": "E", "issue": "Waste", "state": "Delhi",
        "starts_at": "2026-12-14T01:30:00Z", "verified": "FALSE",
        "published": "FALSE", "review_due": "31-01-2027"
    }]
    errors = validate_rows("events", rows)
    assert any("review_due must be YYYY-MM-DD" in e for e in errors)


def test_published_partner_requires_signed_mou():
    rows = [{
        "partner_slug": "p", "name": "P", "partner_type": "NGO",
        "signed_mou": "FALSE", "verified": "TRUE", "published": "TRUE",
        "mou_date": "2026-11-01", "verified_by": "a@b.org",
        "verified_at": "2026-11-02T10:00:00Z", "review_due": "2027-06-30"
    }]
    errors = validate_rows("partners", rows)
    assert any("signed_mou TRUE" in e for e in errors)
