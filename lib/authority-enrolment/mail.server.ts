import "server-only";
import { createClient } from "@supabase/supabase-js";

export type SignInRequest = { email: string; invitationToken: string | null };

const pilotBranch = "codex/authority-led-enrolment";
const pilotURL = "https://owvxggviughmpursepof.supabase.co";

function usesPilotConfiguration() {
  return process.env.VERCEL_GIT_COMMIT_REF === pilotBranch
    || process.env.AUTHORITY_PILOT_MAIL_SECRET !== undefined
    || process.env.NEXT_PUBLIC_SUPABASE_URL === pilotURL;
}

function previewSecret() {
  const secret = process.env.AUTHORITY_PILOT_MAIL_SECRET;
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== pilotBranch
    || process.env.NEXT_PUBLIC_SUPABASE_URL !== pilotURL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || !secret || !/^[a-f0-9]{64}$/.test(secret)) return null;
  return secret;
}

export function mailConfigurationReady() {
  if (usesPilotConfiguration()) return Boolean(previewSecret());
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

// Only the invitation flow can create a new Auth identity. Membership in an
// authority case is a separate, explicit claim by the confirmed guardian.
export async function dispatchAuthorityMail({email, invitationToken}: SignInRequest) {
  if (usesPilotConfiguration()) {
    // A partially configured preview must never use credentials from a different environment.
    const secret = previewSecret();
    if (!secret) throw new Error("Authority pilot mail is not configured.");
    const response = await fetch(pilotURL + "/functions/v1/authority-pilot-mail", {
      method: "POST",
      headers: {"Content-Type": "application/json", "X-Pilot-Secret": secret},
      body: JSON.stringify({email, invitationToken}),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
    });
    if (response.status !== 204) throw new Error("Authority pilot mail unavailable.");
    return;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const options = {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}};
  const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, options);
  const {data: mode, error} = await admin.rpc("authority_reserve_signin", {
    p_email: email, p_token: invitationToken,
  });
  if (error) throw new Error("Authority mail eligibility unavailable.");
  if (mode === "invite" && invitationToken) {
    const issued = await admin.auth.admin.inviteUserByEmail(email);
    if (!issued.error) return;
    // A parallel claim for another enrolment may already have created this identity.
    if (!["email_exists", "user_already_exists"].includes(issued.error.code ?? "")) {
      throw new Error("Authority invitation delivery unavailable.");
    }
  } else if (mode !== "existing") {
    return;
  }
  const auth = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, options);
  const sent = await auth.auth.signInWithOtp({email, options: {shouldCreateUser: false}});
  if (sent.error) throw new Error("Authority sign-in delivery unavailable.");
}

// No recipient or provider output passes through this check.
export async function pilotReadiness() {
  const secret = previewSecret();
  if (!secret) return null;
  try {
    const signal = AbortSignal.timeout(10000);
    const [check, auth] = await Promise.all([
      fetch(pilotURL + "/functions/v1/authority-pilot-mail", {
        method:"POST", headers:{"X-Pilot-Secret":secret, "X-Pilot-Check":"ready"},
        signal, redirect:"error", cache:"no-store", credentials:"omit",
      }),
      fetch(pilotURL + "/auth/v1/settings", {
        headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!},
        signal, redirect:"error", cache:"no-store", credentials:"omit",
      }),
    ]);
    if (!auth.ok || check.status !== 204) return false;
    return (await auth.json())?.external?.email === true;
  } catch { return false; }
}
