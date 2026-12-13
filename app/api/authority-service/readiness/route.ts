import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { pilotReadiness } from "@/lib/authority-enrolment/mail.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = authorityEnrolmentEnabled() ? await pilotReadiness() : null;
  const headers = {"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
  if (status === null) return new Response(null, {status:404,headers});
  return Response.json({ready:status},{status:status ? 200 : 503,headers});
}
