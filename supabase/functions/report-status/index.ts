import { CORS, json, admin, originAllowed, str, rateLimit, ipHash } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!originAllowed(req)) return json({ error: "origin_not_allowed" }, 403);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json();
    const reference = str(body.reference, 16).toUpperCase();
    const email = str(body.email, 120).toLowerCase();
    if (!/^[A-F0-9]{8,16}$/.test(reference) || !/^[^@\s]+@[^@\s]+\\.[^@\s]+$/.test(email)) {
      return json({ error: "not_found" }, 404);
    }

    const db = admin();
    const hash = await ipHash(req);
    if (!await rateLimit(db, hash, "report-status", 8, 3600)) return json({ error: "rate_limited" }, 429);

    const { data, error } = await db.from("environment_reports")
      .select("status,updated_at")
      .eq("public_reference", reference)
      .eq("reporter_email", email)
      .maybeSingle();

    if (error || !data) return json({ error: "not_found" }, 404);
    return json({ status: data.status, updated_at: data.updated_at });
  } catch {
    return json({ error: "bad_request" }, 400);
  }
});
