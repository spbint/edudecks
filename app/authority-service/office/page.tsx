import {cookies} from "next/headers";
import WorkspacePicker from "../WorkspacePicker";
import {selectedAuthority,type Authority} from "../workspace";
import React from "react";
import { MyLearnaWordmark } from "@/app/components/MyLearnaIdentity";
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
  const saved = requested===undefined && workspaces && workspaces.authorities.length>1 && !workspaces.staff_mfa_required
    ? (await cookies()).get("governance-office-"+workspaces.officerUserId)?.value : undefined;
  const authority = selectedAuthority(workspaces?.authorities??[],requested,saved);

  const policy=authority&&workspaces&&!workspaces.staff_mfa_required&&reviewBackend
    ? await (await getServerAuthClient()).rpc("authority_framework",{p_authority_id:authority.id}) : null;
  return (
    <div className={styles.page} data-ml-ui="office">
      <header className={styles.header}>
        <MyLearnaWordmark />
        <span className={styles.product}>Governance</span>
        {workspaces && <a href="/sign-out">Sign out</a>}
      </header>
      <main className={styles.main}>
        <h1>Enrolment register</h1>
        <p>Private trial · Use fictional learners and existing test accounts only.</p>
          {workspaces && !workspaces.staff_mfa_required && authority && reviewBackend && <p><a href={"/authority-service/review?authority="+encodeURIComponent(authority.id)}>Open Governance dashboard</a></p>}
        {!workspaces ? (
          <p>The authority service could not load. Try again later or contact your authority administrator.</p>
        ) : workspaces.staff_mfa_required ? (
          <StaffMfa />
        ) : !workspaces.authorities.length ? (
          <p>Your sign-in has no assigned authority office. <a href="/authority-service/access">Open family reporting</a>.</p>
        ) : (
          <>
            <WorkspacePicker register authorities={workspaces.authorities} selected={authority?.id}
              userId={workspaces.officerUserId} role={authority?(authority.is_registrar?"Registrar":"Officer"):undefined}/>
            {authority ? (
              <OfficeRegister framework={policy?.data?.[0]} unavailable={!!policy?.error} key={workspaces.officerUserId + authority.id + (policy?.data?.[0]?.revision??0)} officerUserId={workspaces.officerUserId} authority={authority} enrolments={workspaces.managed_enrolments.filter((item) => item.authority_id === authority.id)} />
            ) : requested===undefined ? null : <p>No access to that authority. <a href={office}>Return to your register</a>.</p>}
          </>
        )}
      </main>
    </div>
  );
}
