/* Per-environment settings. The publishable key is public by design and protected by Row Level Security. Never put a Supabase secret/service-role key here. */
window.PB = {
  SUPABASE_URL: "https://vwzjbzfqpgzydbgiztmh.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_0qqdFqFXaEvN3zI1UejAFg_Rmo7k4HL",
  FUNCTIONS_BASE: "https://vwzjbzfqpgzydbgiztmh.supabase.co/functions/v1",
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
