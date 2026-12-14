import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  enabled: vi.fn(), ready: vi.fn(), delivery: vi.fn(), after: vi.fn(),
}));
vi.mock("next/server", () => ({after:mocks.after}));
vi.mock("@/lib/authority-enrolment/feature", () => ({authorityEnrolmentEnabled:mocks.enabled}));
vi.mock("@/lib/authority-enrolment/mail.server", () => ({mailConfigurationReady:mocks.ready, dispatchAuthorityMail:mocks.delivery}));
import { POST } from "./route";
const origin = "https://homeschool.example";
function req(data: unknown, sender = origin) {
  return new Request(origin + "/api/authority-service/sign-in", {method:"POST", headers:{origin:sender,"Content-Type":"application/json"},body:JSON.stringify(data)});
}
describe("authority invitation sign-in", () => {
  beforeEach(() => {vi.resetAllMocks();mocks.enabled.mockReturnValue(true);mocks.ready.mockReturnValue(true);});
  it("is dark by default and refuses other origins",async () => {
    mocks.enabled.mockReturnValueOnce(false);
    expect((await POST(req({email:"parent@example.org"}))).status).toBe(404);
    expect((await POST(req({email:"parent@example.org"},"https://unrelated.example"))).status).toBe(403);
    expect(mocks.after).not.toHaveBeenCalled();
  });
  it("refuses malformed input and oversized payloads",async () => {
    for (const input of [{email:42},{email:"a@b.test",invitationToken:"invalid"},{email:"x".repeat(2500)+"@example.org"}])
      expect((await POST(req(input))).status).toBe(400);
    expect(mocks.after).not.toHaveBeenCalled();
  });
  it("avoids identifying a user or invitation in its response",async () => {
    const token = "a".repeat(64);
    const reply = await POST(req({email:" Parent@Example.org ",invitationToken:token}));
    expect(await reply.json()).toEqual({ok:true});
    expect(reply.headers.get("cache-control")).toContain("no-store");
    expect(mocks.delivery).not.toHaveBeenCalled();
    await mocks.after.mock.calls[0][0]();
    expect(mocks.delivery).toHaveBeenCalledWith({email:"parent@example.org",invitationToken:token});
  });
  it("reports a missing mail configuration without scheduling delivery",async () => {
    mocks.ready.mockReturnValue(false);
    expect((await POST(req({email:"parent@example.org"}))).status).toBe(503);
    expect(mocks.after).not.toHaveBeenCalled();
  });
});
