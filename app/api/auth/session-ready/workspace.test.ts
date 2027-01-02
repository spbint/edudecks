import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  auth: { getUser: vi.fn() },
  rpc: vi.fn(),
  members: vi.fn(),
  profiles: vi.fn(),
  backend: { reviewBackend: true, liveBackend: false },
}));
vi.mock("@/lib/authority-enrolment/review-backend", () => db.backend);
vi.mock("@/lib/auth/serverRouteAuth", () => ({
  getAuthenticatedRouteUser: async () => ({ id: "authenticated" }),
  getServerAuthClient: async () => ({
    ...db,
    from: (table: string) => ({
      select: () => (table === "family_members" ? { eq: db.members } : { in: db.profiles }),
    }),
  }),
}));
const user = { id: "current", user_metadata: { user_type: "family", is_registrar: true } };
const access = { authorities: [], staff_mfa_required: false, guardian_enrolments: [] };
const request = () =>
  POST(
    new Request("https://example.test/api/auth/session-ready?role=staff&user_id=someone-else", {
      method: "POST",
      headers: { "x-mylearna-auth-probe": "1" },
    }),
  );
const account = async () => (await (await request()).json()).access;
const owner = { id: "member", family_id: "home", role: "owner" };
const profile = {
  id: "home",
  country_code: "AU",
  jurisdiction_code: "TAS",
  curriculum_framework_id: "curriculum",
  reporting_mode: "family-summary",
};

beforeEach(() => {
  vi.resetAllMocks();
  db.backend.reviewBackend = true;
  db.backend.liveBackend = false;
  vi.stubEnv("AUTHORITY_ENROLMENT_ENABLED", "true");
  vi.stubEnv("VERCEL_ENV", "preview");
  db.auth.getUser.mockResolvedValue({ data: { user } });
  db.members.mockResolvedValue({ data: [] });
  db.rpc.mockResolvedValue({ data: access });
  db.profiles.mockResolvedValue({ data: [profile] });
});
afterEach(() => vi.unstubAllEnvs());

describe("server-verified workspace discovery", () => {
  it("keeps the old GET probe minimal", async () => {
    expect(await (await GET()).json()).toEqual({ ready: true });
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("requires a probe and verified cookie user before any lookup", async () => {
    expect((await POST(new Request("https://example.test"))).status).toBe(403);
    db.auth.getUser.mockResolvedValue({ data: { user: null }, error: { message: "internal" } });
    expect((await request()).status).toBe(401);
    expect(db.members).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("uses the verified user, ignoring claims, query parameters and an absent role", async () => {
    expect(await account()).toEqual({ family: "none", guardian: false, staff: false });
    expect(db.members).toHaveBeenCalledWith("user_id", "current");
    expect(db.profiles).not.toHaveBeenCalled();
    expect(db.rpc).toHaveBeenCalledWith("authority_my_workspaces");
  });
  it("recognises staff before MFA without disclosing data or opening any office", async () => {
    db.rpc.mockResolvedValue({
      data: { ...access, staff_mfa_required: true, managed_enrolments: [{ learner_label: "private" }] },
    });
    const response = await request();
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({
      ready: true,
      access: { staff: true, guardian: false, family: "none" },
    });
  });
  it("distinguishes guardian reporting from staff", async () => {
    db.rpc.mockResolvedValue({ data: { ...access, guardian_enrolments: [{ id: "registration" }] } });
    expect(await account()).toEqual({ guardian: true, family: "none", staff: false });
  });
  it("recognises a dual account and selects the same family as Homeschool", async () => {
    db.rpc.mockResolvedValue({ data: { ...access, authorities: [{ id: "office" }] } });
    db.members.mockResolvedValue({
      data: [{ ...owner, id: "parent", role: "parent", family_id: "other" }, owner],
    });
    db.profiles.mockResolvedValue({ data: [{ id: "other" }, profile] });
    expect(await account()).toEqual({ guardian: false, family: "ready", staff: true });
  });
  it("routes an incomplete family to settings", async () => {
    db.members.mockResolvedValue({ data: [owner] });
    db.profiles.mockResolvedValue({ data: [{ ...profile, jurisdiction_code: null }] });
    expect((await account()).family).toBe("settings");
  });
  it.each([
    { error: { message: "private" } },
    { data: null },
    { data: { authorities: [], guardian_enrolments: [] } },
    { data: { ...access, authorities: [{}] } },
  ])("rejects incomplete authority results", async (value) => {
    db.rpc.mockResolvedValue(value);
    const response = await request();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ready: false });
  });
  it("never starts onboarding when a family lookup fails or an assigned profile is unreadable", async () => {
    db.members
      .mockResolvedValueOnce({ error: { message: "private" } })
      .mockResolvedValueOnce({ data: [owner] });
    db.profiles.mockResolvedValue({ data: [] });
    expect((await request()).status).toBe(503);
    expect((await request()).status).toBe(503);
  });
  it.each([
    [true, "main", "private-pilot", true],
    [true, "main", "true", false],
    [true, "preview", "private-pilot", false],
    [false, "main", "private-pilot", false],
  ] as const)(
    "respects the existing live flag for backend %s, branch %s, mode %s",
    async (live, branch, flag, enabled) => {
      db.backend.liveBackend = live;
      vi.stubEnv("VERCEL_ENV", "production");
      vi.stubEnv("VERCEL_GIT_COMMIT_REF", branch);
      vi.stubEnv("AUTHORITY_ENROLMENT_ENABLED", flag);
      db.rpc.mockResolvedValue({ data: { ...access, staff_mfa_required: true } });
      expect((await account()).staff).toBe(enabled);
      expect(db.rpc).toHaveBeenCalledTimes(enabled ? 1 : 0);
    },
  );
  it.each([
    [false, "true"],
    [true, "false"],
  ] as const)(
    "suppresses disabled staff discovery without disrupting Homeschool",
    async (backend, flag) => {
      db.backend.reviewBackend = backend;
      vi.stubEnv("AUTHORITY_ENROLMENT_ENABLED", flag);
      db.members.mockResolvedValue({ data: [owner] });
      expect(await account()).toEqual({ guardian: false, staff: false, family: "ready" });
      expect(db.rpc).not.toHaveBeenCalled();
    },
  );
});
