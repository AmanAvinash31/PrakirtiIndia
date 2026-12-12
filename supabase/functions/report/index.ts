import { CORS, json, admin, ipHash, verifyTurnstile, rateLimit, str, originAllowed } from "../_shared/util.ts";

const CATEGORIES = ["Air pollution","Water pollution","Illegal dumping","Tree felling","Open burning","Wildlife distress","Other"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!originAllowed(req)) return json({ error: "origin_not_allowed" }, 403);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json();
    if (!body.consent_to_forward) return json({ error: "consent_required" }, 400);
    if (!CATEGORIES.includes(body.category)) return json({ error: "invalid_category" }, 400);
    if (!await verifyTurnstile(body.turnstile_token ?? "", req)) return json({ error: "bot_check_failed" }, 400);

    const description = str(body.description, 700);
    const location = str(body.location_text, 160);
    if (description.length < 20) return json({ error: "description_too_short" }, 400);
    if (location.length < 3) return json({ error: "location_required" }, 400);
    const email = body.reporter_email ? str(body.reporter_email, 120).toLowerCase() : null;
    if (email && !/^[^@\s]+@[^@\s]+\\.[^@\s]+$/.test(email)) return json({ error: "invalid_email" }, 400);
    const photoPath = body.photo_path ? str(body.photo_path, 200) : null;
    if (photoPath && !/^\\d{4}-\\d{2}-\\d{2}\\/[0-9a-f-]{36}\\.(jpg|png|webp)$/i.test(photoPath)) {
      return json({ error: "invalid_photo_path" }, 400);
    }

    const db = admin();
    const hash = await ipHash(req);
    if (!await rateLimit(db, hash, "report", 10, 3600)) return json({ error: "rate_limited" }, 429);

    const { data, error } = await db.from("environment_reports").insert({
      category: body.category,
      location_text: location,
      description,
      reporter_email: email,
      photo_path: photoPath,
      consent_to_forward: true,
      ip_hash: hash
    }).select("public_reference").single();

    if (error || !data) return json({ error: "save_failed" }, 500);
    return json({ ok: true, reference: data.public_reference });
  } catch {
    return json({ error: "bad_request" }, 400);
  }
});
