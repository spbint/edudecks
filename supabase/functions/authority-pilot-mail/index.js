// Private server-to-server staging endpoint. Deploy with verify_jwt=false ONLY
// with the independent high-entropy credential pinned here. No browser calls.
const STAGING = "https://owvxggviughmpursepof.supabase.co";
const PIN = "c8a3c878de54c79cea1ac8f426524539ced92a6d746775130dfcd5f3643590a9";
const hex64 = /^[0-9a-f]{64}$/;
const reply = status => new Response(null, {status, headers: {"Cache-Control": "private, no-store"}});

async function allowed(value, pin) {
  if (!value || !hex64.test(value) || !hex64.test(pin)) return false;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  let mismatch = 0;
  for (let i = 0; i < digest.length; ++i) mismatch |= digest[i] ^ parseInt(pin.slice(2*i, 2*i+2), 16);
  return mismatch === 0;
}

async function readInput(request) {
  if (!request.body || Number(request.headers.get("content-length")) > 2048 ||
      request.headers.has("content-encoding") ||
      request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const bytes = new Uint8Array(2048);
  const reader = request.body.getReader();
  let length = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      if (value.byteLength > bytes.length - length) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    const data = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(bytes.subarray(0, length)));
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        Object.keys(data).some(key => key !== "email" && key !== "invitationToken")) return null;
    const {email, invitationToken} = data;
    if (typeof email !== "string" || email.length > 254 || email !== email.trim().toLowerCase()
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    if (invitationToken !== null && (typeof invitationToken !== "string" || !hex64.test(invitationToken))) return null;
    return {email, invitationToken};
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

// Test dependencies are supplied by the in-process test caller only. The HTTP entry
// point passes the Request and never accepts caller-controlled runtime options.
export async function handler(request, {
  getEnv = name => Deno.env.get(name), send = fetch, pin = PIN,
} = {}) {
  try {
    if (request.method !== "POST" || request.headers.has("origin")
      || !(await allowed(request.headers.get("x-pilot-secret"), pin))) return reply(403);
    if (getEnv("SUPABASE_URL") !== STAGING) return reply(503);
    const service = getEnv("SUPABASE_SERVICE_ROLE_KEY");
    const anon = getEnv("SUPABASE_ANON_KEY");
    if (!service || !anon || service === anon) return reply(503);
    const signal = AbortSignal.timeout(12000);
    // Never forward caller headers, follow redirects, or emit a provider response.
    const post = (path, key, body) => send(STAGING + path, {
      method: "POST", redirect: "error", credentials: "omit", signal,
      headers: {"Content-Type":"application/json", apikey:key, Authorization:"Bearer " + key},
      body: JSON.stringify(body),
    });
    // Readiness calls use no recipient. The SQL function returns before looking up
    // any account or changing any data when the email is empty.
    if (request.headers.get("x-pilot-check") === "ready") {
      const check = await post("/rest/v1/rpc/authority_reserve_signin", service, {p_email:"", p_token:null});
      return reply(check.ok && (await check.text()).trim() === "null" ? 204 : 503);
    }
    const input = await readInput(request);
    if (!input) return reply(400);
    const {email, invitationToken} = input;
    const reservation = await post("/rest/v1/rpc/authority_reserve_signin", service, {
      p_email:email, p_token:invitationToken,
    });
    if (!reservation.ok) return reply(503);
    const mode = await reservation.json();
    if ((mode === "invite" && invitationToken) || (mode === "officer_invite" && invitationToken === null)) {
      const invite = await post("/auth/v1/invite", service, {email});
      if (invite.ok) return reply(204);
      const error = await invite.json().catch(() => ({}));
      if (!["email_exists","user_already_exists"].includes(error?.error_code ?? error?.code)) return reply(503);
    } else if (mode !== "existing") {
      // Same response as successful delivery for a rejected or rate-limited reservation.
      return reply(204);
    }
    const otp = await post("/auth/v1/otp", anon, {email, create_user:false});
    return reply(otp.ok ? 204 : 503);
  } catch {
    return reply(503);
  }
}

if (typeof Deno !== "undefined") Deno.serve(request => handler(request));
