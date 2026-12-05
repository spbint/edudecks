"use server";

import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { getServerAuthClient } from "@/lib/auth/serverRouteAuth";
import { hasSupabaseEnv } from "@/lib/supabaseClient";

export type Invitation = {
  enrolment_id: string;
  invitation_token: string;
  expires_at: string;
};
type Result = { ok: true; invitation?: Invitation } | { ok: false; message: string };

async function mutate(operation: string, args: Record<string, string>): Promise<Result> {
  if (!authorityEnrolmentEnabled() || !hasSupabaseEnv) {
    return { ok: false, message: "The authority service is unavailable." };
  }
  try {
    const client = await getServerAuthClient();
    const { data: actor, error: authError } = await client.auth.getUser();
    if (authError || !actor.user) return { ok: false, message: "Please sign in again." };
    // The database validates the signed-in officer’s authority and the current enrolment state.
    const { data, error } = await client.rpc(operation, args);
    if (error) {
      return { ok: false, message: "The change could not be confirmed. Refresh the register before trying again. If the enrolment exists, issue a replacement invitation." };
    }
    if (operation === "authority_close_enrolment") return { ok: true };
    if (!data || typeof data.enrolment_id !== "string" || typeof data.invitation_token !== "string" ||
        !data.invitation_token || !Number.isFinite(Date.parse(data.expires_at))) {
      return { ok: false, message: "Refresh the register and issue a replacement invitation if needed." };
    }
    return { ok: true, invitation: { enrolment_id: data.enrolment_id, invitation_token: data.invitation_token, expires_at: data.expires_at } };
  } catch {
    return { ok: false, message: "The service could not confirm the change. Refresh the register before retrying." };
  }
}

export async function openEnrolment(authorityId: string, learner: string, guardianEmail: string, requestId: string) {
  return mutate("authority_open_enrolment", {
    p_authority_id: authorityId,
    p_learner_label: learner,
    p_guardian_email: guardianEmail,
    p_request_id: requestId,
  });
}

export async function reissueInvitation(enrolmentId: string) {
  return mutate("authority_reissue_invitation", { p_enrolment_id: enrolmentId });
}

export async function closeEnrolment(enrolmentId: string) {
  return mutate("authority_close_enrolment", { p_enrolment_id: enrolmentId });
}
