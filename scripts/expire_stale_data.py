"""Fallback for projects without pg_cron. Calls the daily expiry function."""
import os

from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

client = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
client.rpc("expire_stale_public_data").execute()
print("Expiry job completed.")
