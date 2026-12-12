import { CORS, json, admin, ipHash, verifyTurnstile, rateLimit, str, originAllowed } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!originAllowed(req)) return json({ error: "origin_not_allowed" }, 403);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json();
    if (!body.consent) return json({ error: "consent_required" }, 400);
    if (!await verifyTurnstile(body.turnstile_token ?? "", req)) return json({ error: "bot_check_failed" }, 400);

    const db = admin();
    const hash = await ipHash(req);
    if (!await rateLimit(db, hash, "newsletter", 5, 3600)) return json({ error: "rate_limited" }, 429);

    const email = str(body.email, 120).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "invalid_email" }, 400);

    const { error } = await db.from("newsletter_subscribers").upsert({
      name: str(body.name, 80),
      email,
      state: str(body.state, 60),
      language: body.language === "hi" ? "hi" : "en",
      consent: true,
      source: "website",
      ip_hash: hash
    }, { onConflict: "email,source" });

    if (error) return json({ error: "save_failed" }, 500);
    return json({ ok: true });
  } catch {
    return json({ error: "bad_request" }, 400);
  }
});
