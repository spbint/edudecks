import { expect, it, vi, beforeEach, afterEach } from "vitest";
import { POST } from "./route";
import { familyReportAddress } from "@/lib/email/sendSupportReportEmail";

const transport = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal("fetch", transport);
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "test/au-homeschool-entry-2412");
  vi.stubEnv("SUPPORT_EMAIL", "different@example.invalid");
  vi.stubEnv("RESEND_FROM", "sender@example.invalid");
  vi.stubEnv("FROM_EMAIL", "");
  vi.stubEnv("RESEND_API_KEY","fictional");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  transport.mockReset();
});
function request(type:string) {
  return new Request("https://example.invalid/api/feedback/report-problem", {method:"POST",
    body:JSON.stringify({type,category:"Other",message:"Fictional test",to:"wrong@example.invalid"})});
}
it.each(["page","question"])("routes %s to the confirmed staging address",async type=>{
  transport.mockResolvedValueOnce(new Response("{}",{status:200}));
  expect((await POST(request(type))).status).toBe(200);
  expect(transport).toHaveBeenCalledTimes(1);
  const [url,init] = transport.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(JSON.parse(String(init?.body))).toMatchObject({to:"hello@mylearna.com",from:"sender@example.invalid"});
});
it.each(["RESEND_FROM","RESEND_API_KEY"])("blocks a missing %s before transport",async key=>{
  vi.spyOn(console,"error").mockImplementation(()=>{});
  vi.stubEnv(key,"");
  expect(await (await POST(request("page"))).json()).toMatchObject({ok:false,error:"email_not_configured"});
  expect(transport).not.toHaveBeenCalled();
});
it("keeps other branches and production unchanged",()=>{
  vi.stubEnv("VERCEL_ENV","production");
  expect(familyReportAddress()).toBe("different@example.invalid");
  vi.stubEnv("VERCEL_ENV","preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF","other");
  expect(familyReportAddress()).toBe("different@example.invalid");
});
