/* Per-environment settings. The anon key is public by design and is
   protected by Row Level Security. Never put the service role key here. */
window.PB = {
  SUPABASE_URL: "https://YOUR_PROJECT.supabase.co",
  SUPABASE_ANON_KEY: "YOUR_ANON_PUBLIC_KEY",
  FUNCTIONS_BASE: "https://YOUR_PROJECT.supabase.co/functions/v1",
  TURNSTILE_SITE_KEY: "",
  SITE_ORIGIN: "https://prakirtibharat.org",

  /* Hard safety flags. Do not enable without written legal sign-off. */
  DONATIONS_ENABLED: false,
  SHOW_IMPACT_STRIP: true,
  CONTACT_EMAIL: "hello@prakirtibharat.org",

  /* Set once the entity is registered. Until then the About page shows
     "Registration in progress" rather than inventing a legal identity. */
  LEGAL_ENTITY_NAME: "",
  LEGAL_REGISTRATION_NUMBER: "",
  LEGAL_ADDRESS: "",
  EIGHTY_G_STATUS: "not_approved"
};
