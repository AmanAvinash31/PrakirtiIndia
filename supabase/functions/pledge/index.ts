import { CORS, json, admin, ipHash, verifyTurnstile, rateLimit, str, originAllowed } from "../_shared/util.ts";

const ALLOWED = ["waste","bottle","energy","transport","tap","sapling"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!originAllowed(req)) return json({ error: "origin_not_allowed" }, 403);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json();
    if (!body.consent) return json({ error: "consent_required" }, 400);
    if (!await verifyTurnstile(body.turnstile_token ?? "", req)) return json({ error: "bot_check_failed" }, 400);

    const habits = Array.isArray(body.habits) ? body.habits.filter((h: string) => ALLOWED.includes(h)) : [];
    if (habits.length < 3) return json({ error: "min_three_habits" }, 400);

    const db = admin();
    const hash = await ipHash(req);
    if (!await rateLimit(db, hash, "pledge", 5, 3600)) return json({ error: "rate_limited" }, 429);

    const { error } = await db.from("pledges").insert({
      email: str(body.email, 120).toLowerCase(),
      habits,
      language: body.language === "hi" ? "hi" : "en",
      consent: true,
      ip_hash: hash
    });

    if (error) return json({ error: "save_failed" }, 500);
    return json({ ok: true });
  } catch {
    return json({ error: "bad_request" }, 400);
  }
});
