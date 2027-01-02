import { NextResponse } from "next/server";
import { getAuthenticatedRouteUser, getServerAuthClient } from "@/lib/auth/serverRouteAuth";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { reviewBackend } from "@/lib/authority-enrolment/review-backend";
import { hasRequiredLearningSettings } from "@/lib/clean/setup/setupFlow";
import { compareFamilyMembership } from "@/lib/clean/family/membershipOrder";
import type { WorkspaceAccess } from "@/lib/auth/workspaceAccess";

function response(body: { ready: false } | { ready: true; access?: WorkspaceAccess }, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

// Keep the original lightweight cookie probe for other clients.
export async function GET() {
  try {
    return (await getAuthenticatedRouteUser())
      ? response({ ready: true })
      : response({ ready: false }, 401);
  } catch {
    return response({ ready: false }, 401);
  }
}

type Client = Awaited<ReturnType<typeof getServerAuthClient>>;
type Membership = {
  id: string;
  family_id: string;
  role: string | null;
  created_at: string | null;
  updated_at: string | null;
};
type Settings = {
  id: string;
  country_code: string | null;
  jurisdiction_code: string | null;
  curriculum_framework_id: string | null;
  reporting_mode: string | null;
};

async function authorityAccess(db: Client) {
  if (!reviewBackend || !authorityEnrolmentEnabled()) return { staff: false, guardian: false };
  const { data, error } = await db.rpc("authority_my_workspaces");
  if (
    error ||
    typeof data?.staff_mfa_required !== "boolean" ||
    !Array.isArray(data.authorities) ||
    !Array.isArray(data.guardian_enrolments) ||
    !data.authorities.every((a: { id?: unknown } | null) => typeof a?.id === "string" && a.id) ||
    !data.guardian_enrolments.every((a: { id?: unknown } | null) => typeof a?.id === "string" && a.id)
  ) {
    throw new Error("Authority lookup unavailable");
  }
  // Before staff verification the database intentionally returns no office details.
  return {
    staff: data.staff_mfa_required || data.authorities.length > 0,
    guardian: data.guardian_enrolments.length > 0,
  };
}

async function familyAccess(db: Client, userId: string): Promise<WorkspaceAccess["family"]> {
  const memberships = await db
    .from("family_members")
    .select("id,family_id,role,created_at,updated_at")
    .eq("user_id", userId);
  if (memberships.error || !Array.isArray(memberships.data))
    throw new Error("Membership lookup unavailable");
  if (!memberships.data.length) return "none";

  // Match the default family selected inside Homeschool, without retrieving learner records.
  const membershipsByUser: Membership[] = memberships.data;
  const members = membershipsByUser
    .map((row) => ({
      id: row.id,
      familyId: row.family_id,
      role: row.role,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }))
    .sort(compareFamilyMembership);
  const profiles = await db
    .from("family_profiles")
    .select("id,country_code,jurisdiction_code,curriculum_framework_id,reporting_mode")
    .in(
      "id",
      members.map((row) => row.familyId),
    );
  if (profiles.error || !Array.isArray(profiles.data)) throw new Error("Family settings unavailable");
  const visible: Settings[] = profiles.data;
  const byId = new Map(visible.map((row) => [row.id, row]));
  const primary = members.find((row) => byId.has(row.familyId));
  const profile = primary && byId.get(primary.familyId);
  if (!profile) throw new Error("Family profile unavailable");
  return hasRequiredLearningSettings({
    countryCode: profile.country_code,
    jurisdictionCode: profile.jurisdiction_code,
    curriculumFrameworkId: profile.curriculum_framework_id,
    reportingMode: profile.reporting_mode || "family-summary",
  })
    ? "ready"
    : "settings";
}

// Read-only. Neither the caller nor the URL supplies the identity or a role.
// The destination's normal authorisation checks are still mandatory.
export async function POST(request: Request) {
  if (request.headers.get("x-mylearna-auth-probe") !== "1") return response({ ready: false }, 403);
  try {
    const db = await getServerAuthClient();
    const { data, error } = await db.auth.getUser();
    if (error || !data.user?.id) return response({ ready: false }, 401);
    const [authority, family] = await Promise.all([authorityAccess(db), familyAccess(db, data.user.id)]);
    return response({ ready: true, access: { ...authority, family } });
  } catch {
    return response({ ready: false }, 503);
  }
}
