import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { mailConfigurationReady } from "@/lib/authority-enrolment/mail.server";
import AuthorityAccess from "./AuthorityAccess";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Authority reporting | MyLearna",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function AuthorityAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  if (!authorityEnrolmentEnabled()) notFound();
  const next = (await searchParams).next;
  // Staging email codes are confined to the configured pilot. Other protected
  // previews use the same account login and office MFA checks as the main app.
  const stagingAccountLogin = process.env.VERCEL_ENV === "preview"
    && process.env.NEXT_PUBLIC_SUPABASE_URL === "https://owvxggviughmpursepof.supabase.co"
    && !mailConfigurationReady();
  return <AuthorityAccess stagingAccountLogin={stagingAccountLogin} openOffice={next === "office" || next === "/authority-service/office"} />;
}
