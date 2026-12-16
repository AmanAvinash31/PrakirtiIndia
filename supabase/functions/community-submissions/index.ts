import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const secretMap = (() => {
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"); }
  catch { return {}; }
})();
const SERVICE_KEY =
  secretMap.default ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  Deno.env.get("SUPABASE_SERVICE_KEY") ??
  "";
const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const allowedOrigins = new Set([
  "https://amanavinash31.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://amanavinash31.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (body: Record<string, unknown>, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors(origin),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const fail = (message: string, status = 400, origin: string | null = null) =>
  json({ error: message }, status, origin);

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const habitsAllowed = new Set(["waste", "bottle", "energy", "transport", "tap", "sapling"]);
const categoriesAllowed = new Set([
  "Air pollution", "Water pollution", "Illegal dumping", "Tree felling",
  "Open burning", "Wildlife concern", "Other",
]);
const mimeExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, max) : "";
}
function validEmail(value: unknown): string {
  const email = cleanText(value, 254).toLowerCase();
  return emailPattern.test(email) ? email : "";
}
async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(SERVICE_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function applyRateLimit(ip: string, route: string, limit: number): Promise<boolean> {
  const keyHash = await hmac(ip || "unknown-client");
  const windowStart = new Date();
  windowStart.setUTCMinutes(0, 0, 0);
  const { data, error } = await admin.rpc("consume_rate_limit", {
    p_key_hash: keyHash,
    p_route: route,
    p_window_start: windowStart.toISOString(),
    p_limit: limit,
  });
  if (error) {
    console.error("Rate-limit service unavailable:", error.message);
    throw new Error("Submission service is temporarily unavailable.");
  }
  return data === true;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return fail("Method not allowed.", 405, origin);
  if (origin && !allowedOrigins.has(origin)) return fail("Origin not allowed.", 403, origin);
  if (!SUPABASE_URL || !SERVICE_KEY) return fail("Submission service is not configured.", 503, origin);

  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > 20_000) return fail("Request is too large.", 413, origin);

  let payload: Record<string, unknown>;
  try {
    const rawBody = await req.text();
    if (rawBody.length > 20_000) return fail("Request is too large.", 413, origin);
    payload = JSON.parse(rawBody);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("Invalid body");
  } catch {
    return fail("Please check the form and try again.", 400, origin);
  }

  const route = cleanText(payload.action, 40);
  const forwardedChain = req.headers.get("x-forwarded-for")?.split(",").map((value) => value.trim()).filter(Boolean);
  const ip = req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    forwardedChain?.at(-1) ||
    "unknown-client";
  const limits: Record<string, number> = {
    volunteer: 3, pledge: 3, "privacy-request": 3, report: 5, "report-upload-url": 5, "report-status": 10,
  };
  if (!limits[route]) return fail("Unknown submission action.", 404, origin);

  try {
    const permitted = await applyRateLimit(ip, route, limits[route]);
    if (!permitted) return fail("Too many attempts. Please try again later.", 429, origin);

    if (route === "volunteer") {
      const full_name = cleanText(payload.full_name, 100);
      const mobile = cleanText(payload.mobile, 10);
      const email = validEmail(payload.email);
      const city = cleanText(payload.city, 100);
      const state = cleanText(payload.state, 80);
      const interest = cleanText(payload.interest, 40);
      if (full_name.length < 2 || !/^[6-9][0-9]{9}$/.test(mobile) || !email ||
          city.length < 2 || state.length < 2 || !interest ||
          payload.age_confirmed !== true || payload.consent !== true) {
        return fail("Please complete all required fields and confirm the consent statements.", 422, origin);
      }
      const { error } = await admin.from("volunteer_registrations").insert({
        full_name, mobile, email, city, state, interest,
        age_confirmed: true, consent: true, ip_hash: await hmac(ip),
      });
      if (error) throw error;
      return json({ ok: true }, 201, origin);
    }

    if (route === "pledge") {
      const email = validEmail(payload.email);
      const habits = Array.isArray(payload.habits)
        ? [...new Set(payload.habits.filter((item): item is string => typeof item === "string"))]
        : [];
      const language = payload.language === "hi" ? "hi" : "en";
      if (!email || habits.length < 3 || habits.length > 6 ||
          habits.some((habit) => !habitsAllowed.has(habit)) || payload.consent !== true) {
        return fail("Choose at least three valid habits and confirm consent.", 422, origin);
      }
      const { error } = await admin.from("pledges").insert({
        email, habits, language, consent: true, ip_hash: await hmac(ip),
      });
      if (error) throw error;
      return json({ ok: true }, 201, origin);
    }

    if (route === "privacy-request") {
      const requester_email = validEmail(payload.email);
      const request_type = cleanText(payload.request_type, 20);
      const rawDetails = typeof payload.details === "string" ? payload.details.trim() : "";
      const details = cleanText(rawDetails, 1000);
      if (!requester_email || !["access", "correction", "deletion"].includes(request_type) ||
          rawDetails.length < 20 || rawDetails.length > 1000 || payload.consent !== true) {
        return fail("Enter a valid email, choose a request type, provide 20–1,000 characters of context and confirm consent.", 422, origin);
      }
      const { data, error } = await admin.from("privacy_requests").insert({
        requester_email, request_type, details, consent: true, ip_hash: await hmac(ip),
      }).select("public_reference").single();
      if (error) throw error;
      return json({ ok: true, reference: data.public_reference }, 201, origin);
    }

    if (route === "report-upload-url") {
      const content_type = cleanText(payload.content_type, 40);
      const size = Number(payload.size);
      if (!mimeExtensions[content_type] || !Number.isFinite(size) || size <= 0 || size > 5 * 1024 * 1024) {
        return fail("Use a JPG, PNG or WebP image under 5 MB.", 422, origin);
      }
      const path = `reports/${crypto.randomUUID()}.${mimeExtensions[content_type]}`;
      const { data, error } = await admin.storage.from("report-photos").createSignedUploadUrl(path, { upsert: false });
      if (error || !data) throw error ?? new Error("Could not prepare photo upload.");
      const signedUrl = data.signedUrl.startsWith("http")
        ? data.signedUrl
        : `${SUPABASE_URL}/storage/v1${data.signedUrl}`;
      return json({ signed_url: signedUrl, path }, 200, origin);
    }

    if (route === "report") {
      const category = cleanText(payload.category, 40);
      const location_text = cleanText(payload.location_text, 160);
      const rawDescription = typeof payload.description === "string" ? payload.description.trim() : "";
      const description = cleanText(rawDescription, 700);
      const reporter_email = payload.reporter_email ? validEmail(payload.reporter_email) : null;
      const photo_path = payload.photo_path ? cleanText(payload.photo_path, 180) : null;
      if (!categoriesAllowed.has(category) || location_text.length < 3 ||
          description.length < 20 || rawDescription.length > 700 ||
          (payload.reporter_email && !reporter_email) || payload.consent_to_forward !== true) {
        return fail("Please check the issue details, description (20–700 characters), email and consent.", 422, origin);
      }
      if (photo_path) {
        if (!/^reports\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(photo_path)) {
          return fail("The selected photo could not be verified. Please upload it again.", 422, origin);
        }
        const { data: photo, error: photoError } = await admin.storage.from("report-photos").download(photo_path);
        if (photoError || !photo || photo.size > 5 * 1024 * 1024 ||
            !["image/jpeg", "image/png", "image/webp"].includes(photo.type)) {
          return fail("The uploaded photo is missing or invalid. Please upload it again.", 422, origin);
        }
        const bytes = new Uint8Array(await photo.arrayBuffer());
        const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
        const isPng = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => bytes[i] === v);
        const isWebp = String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
          String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
        const matchesMime = (photo.type === "image/jpeg" && isJpeg) ||
          (photo.type === "image/png" && isPng) || (photo.type === "image/webp" && isWebp);
        if (!matchesMime) return fail("The uploaded file is not a valid image. Please upload it again.", 422, origin);
      }
      const { data, error } = await admin.from("environment_reports").insert({
        category, location_text, description, reporter_email,
        photo_path, consent_to_forward: true, ip_hash: await hmac(ip),
      }).select("public_reference").single();
      if (error) throw error;
      return json({ ok: true, reference: data.public_reference }, 201, origin);
    }

    if (route === "report-status") {
      const reference = cleanText(payload.reference, 20).toUpperCase();
      const email = validEmail(payload.email);
      if (!/^[A-F0-9]{10}$/.test(reference) || !email) {
        return fail("Enter a valid report reference and the email used when submitting it.", 422, origin);
      }
      const { data, error } = await admin.from("environment_reports")
        .select("status,updated_at")
        .eq("public_reference", reference)
        .eq("reporter_email", email)
        .maybeSingle();
      if (error) throw error;
      if (!data) return fail("We could not find a report matching those details.", 404, origin);
      return json({ status: data.status, updated_at: data.updated_at }, 200, origin);
    }
  } catch (error) {
    console.error("Community submission error:", error instanceof Error ? error.message : "unknown");
    return fail(error instanceof Error && error.message === "Submission service is temporarily unavailable."
      ? error.message : "We could not process this request. Please try again later.", 503, origin);
  }
  return fail("Unknown submission action.", 404, origin);
});
