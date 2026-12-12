"""Validate editor CSV files before they are allowed anywhere near the database."""
import csv
from datetime import datetime
from pathlib import Path

TRUE = {"TRUE", "true", "1", "yes", "Y", "y"}
FALSE = {"FALSE", "false", "0", "no", "N", "n", ""}

KEYS = {
    "impact_metrics": "metric_key",
    "projects": "project_slug",
    "events": "event_slug",
    "resources": "resource_slug",
    "partners": "partner_slug",
}

REQUIRED = {
    "impact_metrics": ["metric_key", "label", "display_value", "verified", "published"],
    "projects": ["project_slug", "title", "issue", "state", "summary", "permission_status", "verified", "published"],
    "events": ["event_slug", "title", "issue", "state", "starts_at", "verified", "published"],
    "resources": ["resource_slug", "title", "category", "summary", "published"],
    "partners": ["partner_slug", "name", "partner_type", "signed_mou", "verified", "published"],
}
PUBLISH_REQUIRED = {
    "impact_metrics": ["source_name", "source_url", "source_date", "verified_by", "verified_at", "review_due"],
    "projects": ["source_name", "source_url", "source_date", "verified_by", "verified_at", "review_due"],
    "events": ["source_name", "source_url", "source_date", "verified_by", "verified_at", "review_due"],
    "resources": ["reviewed_by", "reviewed_at", "review_due"],
    "partners": ["mou_date", "verified_by", "verified_at", "review_due"],
}

DATE_FIELDS = {"source_date", "review_due", "mou_date"}
DATETIME_FIELDS = {"verified_at", "reviewed_at", "starts_at", "ends_at"}


def to_bool(value):
    if value in TRUE:
        return True
    if value in FALSE:
        return False
    raise ValueError("invalid boolean: %s" % value)


def has_value(row, field):
    return str(row.get(field) or "").strip() != ""


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def validate_rows(table, rows):
    errors = []
    key = KEYS[table]
    seen = set()

    for index, row in enumerate(rows, start=2):
        for column in REQUIRED[table]:
            if column not in row:
                errors.append("Row %d: missing required column %s" % (index, column))
        value = str(row.get(key) or "").strip()
        if not value:
            errors.append("Row %d: missing %s" % (index, key))
        elif value in seen:
            errors.append("Row %d: duplicate %s %s" % (index, key, value))
        seen.add(value)

        try:
            published = to_bool(str(row.get("published") or "FALSE").strip())
        except ValueError as exc:
            errors.append("Row %d: %s" % (index, exc))
            published = False

        try:
            verified = to_bool(str(row.get("verified") or "FALSE").strip())
        except ValueError:
            verified = False

        if published and table in {"impact_metrics", "projects", "events", "partners"} and not verified:
            errors.append("Row %d: published records must be verified" % index)

        if published:
            for field in PUBLISH_REQUIRED[table]:
                if not has_value(row, field):
                    errors.append("Row %d: published record missing %s" % (index, field))

        if published and table == "projects":
            if row.get("permission_status") not in {"approved", "not_required"}:
                errors.append("Row %d: permission_status must be approved or not_required" % index)

        if published and table == "partners":
            if not to_bool(str(row.get("signed_mou") or "FALSE").strip()):
                errors.append("Row %d: published partner must have signed_mou TRUE" % index)

        for field in DATE_FIELDS:
            if has_value(row, field):
                try:
                    datetime.strptime(row[field].strip(), "%Y-%m-%d")
                except ValueError:
                    errors.append("Row %d: %s must be YYYY-MM-DD" % (index, field))

        for field in DATETIME_FIELDS:
            if has_value(row, field):
                try:
                    datetime.fromisoformat(row[field].strip().replace("Z", "+00:00"))
                except ValueError:
                    errors.append("Row %d: %s must be an ISO datetime" % (index, field))

    return errors


def validate_all(data_dir="data"):
    errors = []
    for table in KEYS:
        path = Path(data_dir) / ("%s.csv" % table)
        if not path.exists():
            errors.append("Missing file: %s" % path)
            continue
        errors.extend("%s: %s" % (table, e) for e in validate_rows(table, read_csv(path)))
    return errors


if __name__ == "__main__":
    found = validate_all()
    if found:
        print("CSV validation failed:")
        for item in found:
            print(" - %s" % item)
        raise SystemExit(1)
    print("CSV validation passed.")
