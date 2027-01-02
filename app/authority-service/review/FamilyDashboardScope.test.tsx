// Exercise the actual page's bound server action with a fictional database.
import { beforeEach, expect, it, vi } from "vitest";
import Reviews from "./page";
import type { ReviewAction } from "../workspace";

const db = vi.hoisted(() => ({ auth: { getUser: vi.fn() }, rpc: vi.fn() }));
vi.mock("@/lib/auth/serverRouteAuth", () => ({ getServerAuthClient: async () => db }));
vi.mock("@/lib/authority-enrolment/feature", () => ({ authorityEnrolmentEnabled: () => true }));
vi.mock("@/lib/authority-enrolment/review-backend", () => ({ reviewBackend: true }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("./ReviewDesk", () => ({ default: () => null }));
vi.mock("../GovernanceFrame", () => ({ GovernanceFrame: () => null }));
vi.mock("../WorkspacePicker", () => ({ default: () => null }));

const link = { id: "case-a", learner_label: "Avery", authority_name: "Harbour" };
const active = { authorities: [{id:"office",name:"Harbour"}], staff_mfa_required: false, guardian_enrolments: [{ ...link, extra: "not displayed" }] };
const own = {id:link.id, role:"guardian", state:"ready"};
const denied = { data:null, error:{code:"42501"} };

async function getAction(authority = "family"): Promise<ReviewAction> {
  const page = await Reviews({ searchParams: Promise.resolve({authority}) });
  return page.props.reviewAction;
}

beforeEach(() => {
  vi.resetAllMocks();
  db.auth.getUser.mockResolvedValue({ data: {user:{id:"original"}} });
  db.rpc.mockImplementation(async (name:string) => {
    if (name==="authority_my_workspaces") return {data:active};
    if (name==="authority_review_queue") return {data:[own,{...own,role:"officer"},{...own,id:"case-b"}]};
    if (name==="authority_admin_offices" || name==="authority_framework") return {data:[]};
    throw Error("Unexpected RPC");
  });
});

it("returns only the current guardian's linked learners and summary fields", async () => {
  const action=await getAction();
  expect(await action("family_home",{})).toEqual({data:{enrolments:[link],rows:[own]},error:null});
});
it("rejects the family summary inside the office, even with dual membership", async () => {
  const action=await getAction("office");
  expect(await action("family_home",{})).toEqual(denied);
});
it.each(["new account","removed","mfa"] as const)("rejects changes since the page opened (%s)", async reason => {
  const action=await getAction();
  db.rpc.mockClear();
  if (reason==="new account") db.auth.getUser.mockResolvedValue({data:{user:{id:"other"}}});
  else db.rpc.mockResolvedValue({data:reason==="removed"?{...active,guardian_enrolments:[]}:{...active,staff_mfa_required:true}});
  for(const op of ["family_home","correspondence","registration","queue"]) {
    expect(await action(op,{command:"list"})).toEqual(denied);
  }
  expect(db.rpc.mock.calls.every(([name])=>name==="authority_my_workspaces")).toBe(true);
});
