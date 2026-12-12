import { CORS, json, admin, ipHash, verifyTurnstile, rateLimit, originAllowed } from "../_shared/util.ts";

const TYPES = ["image/jpeg","image/png","image/webp"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!originAllowed(req)) return json({ error: "origin_not_allowed" }, 403);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json();
    if (!TYPES.includes(body.content_type)) return json({ error: "invalid_type" }, 400);
    if (!Number.isInteger(body.size) || body.size < 1 || body.size > 5 * 1024 * 1024) return json({ error: "too_large" }, 400);
    if (!await verifyTurnstile(body.turnstile_token ?? "", req)) return json({ error: "bot_check_failed" }, 400);

    const db = admin();
    const hash = await ipHash(req);
    if (!await rateLimit(db, hash, "report-upload", 5, 3600)) return json({ error: "rate_limited" }, 429);

    const ext = body.content_type.split("/")[1].replace("jpeg", "jpg");
    const path = `${new Date().toISOString().slice(0,10)}/${crypto.randomUUID()}.${ext}`;

    const { data, error } = await db.storage.from("report-photos").createSignedUploadUrl(path);
    if (error || !data) return json({ error: "sign_failed" }, 500);

    return json({ signed_url: data.signedUrl, path });
  } catch {
    return json({ error: "bad_request" }, 400);
  }
});
