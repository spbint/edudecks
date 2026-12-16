import { notFound, redirect } from "next/navigation";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { getServerAuthClient } from "@/lib/auth/serverRouteAuth";
import { reviewBackend } from "@/lib/authority-enrolment/review-backend";
import ReviewDesk from "./ReviewDesk";

export const metadata = { title: "Evidence review | MyLearna Governance", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function Reviews() {
  if (!authorityEnrolmentEnabled() || !reviewBackend) notFound();
  const client = await getServerAuthClient();
  const {data:{user}} = await client.auth.getUser();
  if (!user) redirect("/authority-service/access");
  const {data,error} = await client.rpc("authority_my_workspaces");
  if (error || !data) return <main>Unable to check your review access. <a href="/authority-service/access">Return to sign-in</a></main>;
  if (data.staff_mfa_required) redirect("/authority-service/office");
  if (!data.authorities?.length && !data.guardian_enrolments?.length) notFound();
  const offices=data.authorities?.length ? await client.rpc("authority_admin_offices") : null;
  return <ReviewDesk offices={offices?.data??[]} registrar={data.authorities.some((o:{is_registrar:boolean})=>o.is_registrar)} key={user.id} userId={user.id} office={data.authorities.length > 0}/>;
}
