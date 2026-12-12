"""Upsert validated CSV rows into Supabase. Server side only."""
import csv
import os
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client

from validate_csv import validate_all, to_bool

load_dotenv()

SUPABASE_URL = os.environ["SUPABASE_URL"]
SERVICE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
client = create_client(SUPABASE_URL, SERVICE_KEY)

CONFIG = {
    "impact_metrics": {"conflict": "metric_key", "bool": ["verified", "published"],
                       "int": ["sort_order"], "num": ["value_number"]},
    "projects": {"conflict": "project_slug", "bool": ["verified", "published"],
                 "int": ["volunteer_needed", "progress_percent"], "num": ["budget_total", "amount_raised"]},
    "events": {"conflict": "event_slug", "bool": ["verified", "published"],
               "int": ["capacity", "spots_available"], "num": []},
    "resources": {"conflict": "resource_slug", "bool": ["published"], "int": ["sort_order"], "num": []},
    "partners": {"conflict": "partner_slug", "bool": ["signed_mou", "verified", "published"],
                 "int": [], "num": []},
}


def clean(row, config):
    payload = {}
    for key, raw in row.items():
        value = (raw or "").strip()
        if key in config["bool"]:
            payload[key] = to_bool(value)
        elif key in config["int"]:
            payload[key] = int(value) if value else None
        elif key in config["num"]:
            payload[key] = float(value) if value else None
        else:
            payload[key] = value if value else None
    return payload


def main():
    errors = validate_all("data")
    if errors:
        print("CSV validation failed. Nothing was synced.")
        for item in errors:
            print(" - %s" % item)
        raise SystemExit(1)

    for table, config in CONFIG.items():
        path = Path("data") / ("%s.csv" % table)
        with open(path, newline="", encoding="utf-8") as handle:
            rows = [clean(r, config) for r in csv.DictReader(handle)]
        if not rows:
            print("%s: nothing to sync" % table)
            continue
        client.table(table).upsert(rows, on_conflict=config["conflict"]).execute()
        client.table("audit_log").insert({
            "actor_email": "csv-sync", "table_name": table,
            "action": "csv_upsert", "payload": {"row_count": len(rows)}
        }).execute()
        print("%s: synced %d rows" % (table, len(rows)))

    print("All data synced.")


if __name__ == "__main__":
    main()
