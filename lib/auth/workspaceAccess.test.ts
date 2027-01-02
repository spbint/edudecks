import { afterEach, expect, it, vi } from "vitest";
import { decideWorkspace, resolveWorkspace, type WorkspaceAccess } from "./workspaceAccess";

const staff: WorkspaceAccess = { staff: true, family: "none", guardian: false };
const family: WorkspaceAccess = { staff: false, family: "ready", guardian: false };
const both = { ...family, staff: true };
const report = { ...staff, staff: false, guardian: true };
afterEach(() => vi.unstubAllGlobals());

it("keeps staff behind the office gate even on a family return path", () => {
  expect(decideWorkspace(staff, "/my-profile")).toEqual({
    kind: "open",
    path: "/authority-service/office",
  });
  expect(decideWorkspace(staff, "/my-day", "family")).toEqual({ kind: "choose", products: ["office"] });
});
it("distinguishes authority reporting without assuming a staff or homeschool role", () => {
  expect(decideWorkspace(report, "/my-day")).toEqual({
    kind: "open",
    path: "/authority-service/review?authority=family#home",
  });
  expect(decideWorkspace({ ...both, guardian: true }, "/my-day")).toEqual({
    kind: "choose",
    products: ["office", "family", "reporting"],
  });
});
it("keeps marketplace and learner context on the chosen workspace", () => {
  for (const path of [
    "/my-resources?add_marketplace=example",
    "/my-pathways?subject=maths",
    "/my-learna?learner_id=test",
  ]) {
    expect(decideWorkspace(both, path, "family")).toEqual({ kind: "open", path });
    expect(decideWorkspace(both, path, "office")).toEqual({
      kind: "open",
      path: "/authority-service/office",
    });
  }
});
it.each([
  "//example.test",
  "https://example.test",
  "/sign-out",
  "/api/unknown",
  "/login",
  "/my-day/../../admin",
  "/my-day\\foo",
  "/auth/callback",
  "/authority-service/review?authority=x",
])("rejects unrelated or unsafe return path %s", (path) => {
  expect(decideWorkspace(family, path)).toEqual({ kind: "open", path: "/my-day" });
});
it("rejects malformed role payloads and does not trust a server-provided destination", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({ ready: true, access: { ...family, staff: "true" }, path: "/my-profile" }),
      }),
  );
  expect(await resolveWorkspace("/my-day")).toEqual({ kind: "unavailable" });
});
it("retains the original invitation and founder gates", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ready: true }) }));
  for (const path of ["/authority-service/access", "/authority-service/office", "/founder?tab=review"]) {
    expect(await resolveWorkspace(path)).toEqual({ kind: "open", path });
  }
});
