import "server-only";
import { createHash } from "node:crypto";
import { RESEND_API_URL, resolveMylearnaEmailFrom, resolveResendApiKey } from "@/lib/email/resendConfig";
import { authorityEnrolmentEnabled } from "./feature";

export type MailStatus = "accepted" | "unavailable" | "unconfirmed";
type Invitation = { enrolment_id: string; invitation_token: string; expires_at: string };
type Recipient = { id:string; status:string; guardian_email:string; expires_at:string };

// Called only after a successful officer RPC. Do not use client-supplied
// recipients, learner text, origins or message bodies in the outbound request.
export async function sendInvitation(invite: Invitation, recipients: Recipient[]): Promise<MailStatus> {
  const from = resolveMylearnaEmailFrom();
  const key = resolveResendApiKey();
  if (!authorityEnrolmentEnabled() || process.env.VERCEL_ENV !== "production" || !key || !from ||
      !/^[a-f0-9]{64}$/.test(invite.invitation_token)) return "unavailable";
  const row = recipients.find(r=>r.id===invite.enrolment_id && r.status==="invited" &&
    Date.parse(r.expires_at)===Date.parse(invite.expires_at) && Date.parse(r.expires_at)>Date.now());
  if (!row || !/^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+$/.test(row.guardian_email)) return "unavailable";
  const url = "https://www.mylearna.com/authority-service/access#invite="+invite.invitation_token;
  const intro = "You have been invited to the MyLearna Governance private pilot. Sign in with this email address to review the invitation before accepting.";
  const footer = "This link is for you only. Do not forward it. If you did not expect this invitation, ignore this email.";
  try {
    const result = await fetch(RESEND_API_URL, {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Bearer "+key, "Content-Type":"application/json",
        "Idempotency-Key":"governance-"+createHash("sha256").update(invite.invitation_token).digest("hex") },
      body: JSON.stringify({
        from, to: [row.guardian_email], subject: "Your MyLearna Governance invitation",
        text: [intro,url,footer].join("\n\n"),
        html: '<div style="max-width:520px;margin:auto;font:16px/1.55 Arial,sans-serif;color:#17254c;padding:24px">'+
          '<strong style="color:#2857db">MyLearna Governance</strong><h1 style="font-size:24px">Review your invitation</h1><p>'+intro+
          '</p><p><a style="display:inline-block;background:#214bbd;color:white;padding:12px 18px;border-radius:8px" href="'+url+
          '">Review invitation</a></p><p style="font-size:14px">'+footer+'</p></div>'
      })
    });
    return result.ok && (await result.json())?.id ? "accepted" : "unconfirmed";
  } catch { return "unconfirmed"; }
}
