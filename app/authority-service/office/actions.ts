"use server";

import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { getServerAuthClient } from "@/lib/auth/serverRouteAuth";
import { hasSupabaseEnv } from "@/lib/supabaseClient";

import { sendInvitation, type MailStatus } from "@/lib/authority-enrolment/invite-mail.server";

export type Invitation = {
  mail?: MailStatus;
  enrolment_id: string;
  invitation_token: string;
  expires_at: string;
};
type Result = { ok: true; invitation?: Invitation } | { ok: false; message: string };

async function mutate(operation: string, args: Record<string, string>, emailInvite = false, authorityId?:string, revision?:number): Promise<Result> {
  if (!authorityEnrolmentEnabled() || !hasSupabaseEnv) {
    return { ok: false, message: "The authority service is unavailable." };
  }
  try {
    const client = await getServerAuthClient();
    const { data: actor, error: authError } = await client.auth.getUser();
    if (authError || !actor.user) return { ok: false, message: "Please sign in again." };
    if (operation === "authority_open_enrolment" && actor.user.email &&
        actor.user.email.trim().toLowerCase() === args.p_guardian_email.trim().toLowerCase()) {
      return { ok: false, message: "Use a different email for the guardian. You are signed in as the officer." };
    }
    if (operation !== "authority_open_enrolment") {
      const workspace=await client.rpc("authority_my_workspaces");
      if (!authorityId || workspace.error || workspace.data?.staff_mfa_required!==false ||
          !workspace.data.managed_enrolments?.some((e:{id:string;authority_id:string})=>
            e.id===args.p_enrolment_id && e.authority_id===authorityId)) {
        return {ok:false,message:"Return to the correct authority register and refresh."};
      }
    }
    // The database validates the signed-in officer’s authority and the current enrolment state.
    const { data, error } = revision!==undefined && operation==="authority_open_enrolment"
      ? await client.rpc("authority_checked_enrolment",{...args,p_revision:revision})
      : await client.rpc(operation,args);
    if(error?.code==="PT409"&&operation==="authority_open_enrolment")return {ok:false,message:"Registration requirements changed. Reload and confirm the current framework."};
    if (error) {
      return { ok: false, message: "The change could not be confirmed. Refresh the register before trying again. If the enrolment exists, issue a replacement invitation." };
    }
    if (operation === "authority_close_enrolment") return { ok: true };
    if (!data || typeof data.enrolment_id !== "string" || typeof data.invitation_token !== "string" ||
        !data.invitation_token || !Number.isFinite(Date.parse(data.expires_at))) {
      return { ok: false, message: "Refresh the register and issue a replacement invitation if needed." };
    }
    const invitation: Invitation = { enrolment_id: data.enrolment_id, invitation_token: data.invitation_token, expires_at: data.expires_at };
    if (emailInvite === true) {
      invitation.mail = "unavailable";
      try {
        const workspace = await client.rpc("authority_my_workspaces");
        if (!workspace.error && workspace.data?.staff_mfa_required === false && Array.isArray(workspace.data.managed_enrolments)) {
          invitation.mail = await sendInvitation(invitation, workspace.data.managed_enrolments);
        }
      } catch { /* Keep the committed invitation available for manual delivery. */ }
    }
    return { ok: true, invitation };
  } catch {
    return { ok: false, message: "The service could not confirm the change. Refresh the register before retrying." };
  }
}

export async function openEnrolment(authorityId: string, learner: string, guardianEmail: string, requestId: string, emailInvite = false, revision?:number) {
  return mutate("authority_open_enrolment", {
    p_authority_id: authorityId,
    p_learner_label: learner,
    p_guardian_email: guardianEmail,
    p_request_id: requestId,
  }, emailInvite,undefined,revision);
}

export async function reissueInvitation(enrolmentId: string, emailInvite = false, authorityId?:string) {
  return mutate("authority_reissue_invitation", { p_enrolment_id: enrolmentId }, emailInvite, authorityId);
}

export async function closeEnrolment(enrolmentId: string, authorityId?:string) {
  return mutate("authority_close_enrolment", { p_enrolment_id: enrolmentId }, false, authorityId);
}
