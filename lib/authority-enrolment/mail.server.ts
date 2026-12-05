import "server-only";
import { createClient } from "@supabase/supabase-js";

export type SignInRequest = { email: string; invitationToken: string | null };

export function mailConfigurationReady() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

// Only the invitation flow can create a new Auth identity. Membership in an
// authority case is a separate, explicit claim by the confirmed guardian.
export async function dispatchAuthorityMail({email, invitationToken}: SignInRequest) {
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
