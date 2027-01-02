vi.mock("server-only", () => ({}));
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AuthorityOffice from "./page";
import { closeEnrolment, openEnrolment, reissueInvitation } from "./actions";

const mocks = vi.hoisted(() => ({ enabled: vi.fn(), user: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/authority-enrolment/feature", () => ({ authorityEnrolmentEnabled: mocks.enabled }));
vi.mock("@/lib/supabaseClient", () => ({ hasSupabaseEnv: true, supabase: {} }));
vi.mock("@/lib/auth/serverRouteAuth", () => ({
  getServerAuthClient: () => ({ auth: { getUser: mocks.user }, rpc: mocks.rpc }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/authority-enrolment/review-backend", () => ({ reviewBackend:true }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
  notFound: () => { throw new Error("not found"); },
  redirect: (location: string) => { throw new Error("redirect " + location); },
}));
const renderOffice = async (authority?: string) =>
  renderToStaticMarkup(await AuthorityOffice({ searchParams: Promise.resolve({ authority }) }));

describe("authority enrolment office", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.enabled.mockReturnValue(true);
    mocks.user.mockResolvedValue({ data: { user: { id: "officer" } } });
  });

  it("keeps the office and every mutation off when the pilot is disabled", async () => {
    mocks.enabled.mockReturnValue(false);
    await expect(renderOffice()).rejects.toThrow("not found");
    const results = await Promise.all([
      openEnrolment("tenant", "learner", "guardian@example.test", "nonce"),
      closeEnrolment("learner"),
      reissueInvitation("learner"),
    ]);
    expect(results.every(result => !result.ok)).toBe(true);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("hands a signed-out officer to the authority login and refuses direct actions", async () => {
    mocks.user.mockResolvedValue({ data: { user: null } });
    await expect(renderOffice()).rejects.toThrow("/authority-service/access");
    expect((await closeEnrolment("learner")).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("requires staff MFA before rendering any learner records", async () => {
    mocks.rpc.mockResolvedValue({ data: {
      authorities: [{ id: "a", name: "Example authority" }], staff_mfa_required: true,
      managed_enrolments: [{ learner_label: "Protected learner" }],
    } });
    const html = await renderOffice();
    expect(html).toContain("Verify your staff sign-in");
    expect(html).not.toContain("Protected learner");
    expect(html).not.toContain("Example authority");
  });

  it("renders only records in the selected assigned authority, and rejects an unknown authority", async () => {
    mocks.rpc.mockResolvedValue({ data: { staff_mfa_required:false, authorities: [{ id: "a", name: "North district" }, { id: "b", name: "East district" }], managed_enrolments: [
      { id: "1", learner_label: "North learner", authority_id: "a", status: "active" },
      { id: "2", learner_label: "East learner", authority_id: "b", status: "active" },
    ] } });
    const html = await renderOffice("b");
    expect(html).toContain('href="/authority-service/office?authority=a"');
    expect(html).toContain('href="/authority-service/office?authority=b" aria-current="page"');
    expect(html).toContain("East learner");
    expect(html).not.toContain("North learner");
    expect(await renderOffice("elsewhere")).not.toContain("East learner");
  });

  it("sends verified staff to the only assigned dashboard before loading a register", async () => {
    mocks.rpc.mockResolvedValue({data:{staff_mfa_required:false,authorities:[{id:"north",name:"North"}],managed_enrolments:[]}});
    await expect(renderOffice()).rejects.toThrow("redirect /authority-service/review?authority=north");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("links the first workspace choice to dashboards and keeps the roster hidden", async () => {
    mocks.rpc.mockResolvedValue({data:{staff_mfa_required:false,authorities:[{id:"a",name:"North"},{id:"b",name:"East"}],
      managed_enrolments:[{authority_id:"a",learner_label:"Private learner"}]}});
    const html=await renderOffice();
    expect(html).toContain("Choose an authority");
    expect(html).toContain('href="/authority-service/review?authority=a"');
    expect(html).toContain('href="/authority-service/review?authority=b"');
    expect(html).not.toContain("Private learner");
    expect(html).not.toContain("Create enrolment");
  });

  it("fails closed on an incomplete membership response", async () => {
    mocks.rpc.mockResolvedValue({data:{authorities:[{id:"north",name:"Hidden authority"}],managed_enrolments:[]}});
    const html=await renderOffice();
    expect(html).toContain("could not check");
    expect(html).not.toContain("Hidden authority");
  });

  it("passes the same request identity to the database and does not echo a raw database error", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "sensitive raw provider diagnostics" } });
    const result = await openEnrolment("north", "Learner", "guardian@example.test", "request-1");
    expect(mocks.rpc).toHaveBeenCalledWith("authority_open_enrolment", {
      p_authority_id: "north", p_learner_label: "Learner", p_guardian_email: "guardian@example.test", p_request_id: "request-1",
    });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain("sensitive raw provider diagnostics");
  });
});

it("explains self-invitations without calling the enrolment RPC",async()=>{
  mocks.enabled.mockReturnValue(true);
  mocks.user.mockResolvedValue({data:{user:{email:"Office@example.test"}}});
  mocks.rpc.mockClear();
  expect(await openEnrolment("id","Test","office@example.test","id")).toMatchObject({ok:false,message:expect.stringContaining("different email")});
  expect(mocks.rpc).not.toHaveBeenCalled();
});
