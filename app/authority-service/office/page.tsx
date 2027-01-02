import {cookies} from "next/headers";
import WorkspacePicker from "../WorkspacePicker";
import {selectedAuthority,type Authority} from "../workspace";
import React from "react";
import { GovernanceFrame } from "../GovernanceFrame";
import frame from "../governance.module.css";
import { notFound, redirect } from "next/navigation";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { getServerAuthClient } from "@/lib/auth/serverRouteAuth";
import { hasSupabaseEnv } from "@/lib/supabaseClient";
import OfficeRegister, { type Enrolment } from "./register";
import { reviewBackend } from "@/lib/authority-enrolment/review-backend";
import styles from "./office.module.css";
import StaffMfa from "./staff-mfa";

export const metadata = { title: "Staff workspace | MyLearna Governance", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";


type Workspaces = { officerUserId: string; staff_mfa_required: boolean; authorities: Authority[]; managed_enrolments: Enrolment[] };
const login = "/authority-service/access?next=%2Fauthority-service%2Foffice";

async function loadWorkspaces(): Promise<Workspaces | "signed-out" | null> {
  if (!hasSupabaseEnv) return null;
  try {
    const client = await getServerAuthClient();
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return "signed-out";
    const { data, error } = await client.rpc("authority_my_workspaces");
    if (error || typeof data?.staff_mfa_required !== "boolean" || !Array.isArray(data?.authorities) || !Array.isArray(data?.managed_enrolments)) return null;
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
  const saved = requested===undefined && workspaces && workspaces.authorities.length>1 && !workspaces.staff_mfa_required
    ? (await cookies()).get("governance-office-"+workspaces.officerUserId)?.value : undefined;
  if (!workspaces) return <GovernanceFrame><p role="alert">We could not check your staff access. Reload the page or contact your administrator.</p></GovernanceFrame>;
  if (workspaces.staff_mfa_required) return <GovernanceFrame signedIn><StaffMfa /></GovernanceFrame>;
  if (!workspaces.authorities.length) return <GovernanceFrame signedIn>
    <p>No authority office is assigned to your account. <a href="/authority-service/access">Open family reporting</a></p>
  </GovernanceFrame>;

  const authority = selectedAuthority(workspaces.authorities, requested, saved);
  if (!authority) return <GovernanceFrame signedIn wide>
    <h1>Choose an authority</h1>
    {requested !== undefined && <p role="alert">No access to that authority. Select an assigned workspace below.</p>}
    <p className={frame.intro}>Select where you want to work. Each authority has its own records.</p>
    <WorkspacePicker register={!reviewBackend} authorities={workspaces.authorities} userId={workspaces.officerUserId}/>
  </GovernanceFrame>;

  // The bare office URL is the staff entrance. Explicit, authorised register
  // links stay on this page, including after server action refreshes.
  const dashboard = "/authority-service/review?authority=" + encodeURIComponent(authority.id);
  if (reviewBackend && requested === undefined) redirect(dashboard);
  const policy = reviewBackend
    ? await (await getServerAuthClient()).rpc("authority_framework",{p_authority_id:authority.id}) : null;
  return <GovernanceFrame signedIn wide>
    <div className={styles.page} data-ml-ui="office">
      <div className={styles.main}>
        <WorkspacePicker register authorities={workspaces.authorities} selected={authority.id}
          userId={workspaces.officerUserId} role={authority.is_registrar ? "Registrar" : "Officer"}/>
        <div className={styles.toolbar}>
          <h1>Enrolment register</h1>
          {reviewBackend && <a href={dashboard}>← Governance dashboard</a>}
        </div>
        <p>Use fictional learners and existing test accounts only.</p>
        <OfficeRegister framework={policy?.data?.[0]} unavailable={!!policy?.error}
          key={workspaces.officerUserId + authority.id + (policy?.data?.[0]?.revision??0)}
          officerUserId={workspaces.officerUserId} authority={authority}
          enrolments={workspaces.managed_enrolments.filter(item => item.authority_id === authority.id)} />
      </div>
    </div>
  </GovernanceFrame>;
}
