import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "";
export const CORS = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN || "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

export function originAllowed(req: Request) {
  const origin = req.headers.get("origin");
  // Browser requests must originate from the explicitly configured production site.
  // Non-browser calls without an Origin header remain subject to rate limits and Turnstile.
  return !origin || (!!ALLOWED_ORIGIN && origin === ALLOWED_ORIGIN);
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" }
  });
}

export function admin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } }
  );
}

export async function ipHash(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const salt = Deno.env.get("IP_SALT");
  if (!salt || salt.length < 24) throw new Error("ip_salt_not_configured");
  const data = new TextEncoder().encode(ip + salt);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyTurnstile(token: string, req: Request) {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  // Fail closed: missing Turnstile configuration must never disable bot protection.
  if (!secret) return false;
  if (!token) return false;
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) body.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", body, signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return false;
    const out = await res.json().catch(() => ({}));
    return out.success === true;
  } catch {
    // Fail closed: network errors and timeouts must not bypass bot protection.
    return false;
  }
}

export async function rateLimit(db: ReturnType<typeof admin>, hash: string, route: string, limit = 5, windowSeconds = 3600) {
  const { data, error } = await db.rpc("consume_rate_limit", {
    p_key_hash: hash, p_route: route, p_limit: limit, p_window_seconds: windowSeconds
  });
  // Fail closed if the database rate-limit service is unavailable.
  if (error) return false;
  return data === true;
}

export function str(v: unknown, max: number) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
