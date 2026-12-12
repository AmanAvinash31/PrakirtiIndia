import { CORS, json, admin, ipHash, verifyTurnstile, rateLimit, str, originAllowed } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!originAllowed(req)) return json({ error: "origin_not_allowed" }, 403);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json();
    if (!body.consent || !body.age_confirmed) return json({ error: "consent_required" }, 400);
    if (!await verifyTurnstile(body.turnstile_token ?? "", req)) return json({ error: "bot_check_failed" }, 400);

    const db = admin();
    const hash = await ipHash(req);
    if (!await rateLimit(db, hash, "volunteer", 5, 3600)) return json({ error: "rate_limited" }, 429);

    const mobile = str(body.mobile, 10);
    if (!/^[6-9][0-9]{9}$/.test(mobile)) return json({ error: "invalid_mobile" }, 400);

    const { error } = await db.from("volunteer_registrations").insert({
      full_name: str(body.full_name, 80),
      mobile,
      email: str(body.email, 120).toLowerCase(),
      city: str(body.city, 80),
      state: str(body.state, 60),
      interest: str(body.interest, 40),
      age_confirmed: true,
      consent: true,
      ip_hash: hash
    });
    if (error) return json({ error: "save_failed" }, 500);
    return json({ ok: true });
  } catch {
    return json({ error: "bad_request" }, 400);
  }
});
