import React from "react";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { getServerAuthClient } from "@/lib/auth/serverRouteAuth";
import { hasSupabaseEnv } from "@/lib/supabaseClient";
import OfficeRegister, { type Enrolment } from "./register";
import { reviewBackend } from "@/lib/authority-enrolment/review-backend";
import styles from "./office.module.css";
import StaffMfa from "./staff-mfa";

export const metadata = { title: "Authority enrolments | MyLearna", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

type Authority = { id: string; name: string };
type Workspaces = { officerUserId: string; staff_mfa_required: boolean; authorities: Authority[]; managed_enrolments: Enrolment[] };
const office = "/authority-service/office";
const login = "/authority-service/access?next=%2Fauthority-service%2Foffice";

async function loadWorkspaces(): Promise<Workspaces | "signed-out" | null> {
  if (!hasSupabaseEnv) return null;
  try {
    const client = await getServerAuthClient();
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return "signed-out";
    const { data, error } = await client.rpc("authority_my_workspaces");
    if (error || !Array.isArray(data?.authorities) || !Array.isArray(data?.managed_enrolments)) return null;
    return { officerUserId: auth.user.id, staff_mfa_required: data.staff_mfa_required === true, authorities: data.authorities, managed_enrolments: data.managed_enrolments };
  } catch {
    return null;
  }
}

export default async function AuthorityOffice({ searchParams }: { searchParams: Promise<{ authority?: string }> }) {
  if (!authorityEnrolmentEnabled()) notFound();
  const workspaces = await loadWorkspaces();
  if (workspaces === "signed-out") redirect(login);
  const { authority: requested } = await searchParams;
  const authority = requested
    ? workspaces?.authorities.find((item) => item.id === requested)
    : workspaces?.authorities[0];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Image src="/branding/mylearna-wordmark.png" width={129} height={29} alt="MyLearna" />
        <span>Authority</span>
        {workspaces && <a href="/sign-out">Sign out</a>}
      </header>
      <main className={styles.main}>
        <h1>Enrolment register</h1>
        <p>Private trial · Use fictional learners and existing test accounts only.</p>
          {workspaces && !workspaces.staff_mfa_required && authority && reviewBackend && <p><a href="/authority-service/review">Open review dashboard</a></p>}
        {!workspaces ? (
          <p>The authority service could not load. Try again later or contact your authority administrator.</p>
        ) : workspaces.staff_mfa_required ? (
          <StaffMfa />
        ) : !workspaces.authorities.length ? (
          <p>Your sign-in has no assigned authority office. <a href="/authority-service/access">Open family reporting</a>.</p>
        ) : (
          <>
            {workspaces.authorities.length > 1 && (
              <nav className={styles.switcher} aria-label="Switch authority account holder">
                <strong>Account holder</strong>
                {workspaces.authorities.map((item) => <a key={item.id}
                  href={office + "?authority=" + encodeURIComponent(item.id)}
                  aria-current={authority?.id === item.id ? "page" : undefined}>{item.name}</a>)}
              </nav>
            )}
            {authority ? (
              <OfficeRegister key={workspaces.officerUserId + authority.id} officerUserId={workspaces.officerUserId} authority={authority} enrolments={workspaces.managed_enrolments.filter((item) => item.authority_id === authority.id)} />
            ) : <p>No access to that authority. <a href={office}>Return to your register</a>.</p>}
          </>
        )}
      </main>
    </div>
  );
}
