import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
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
  return <AuthorityAccess openOffice={next === "office" || next === "/authority-service/office"} />;
}
