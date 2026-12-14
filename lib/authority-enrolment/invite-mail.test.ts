import { afterEach, expect, it, vi } from "vitest";
import { sendInvitation } from "./invite-mail.server";
vi.mock("server-only",()=>({}));
vi.mock("./feature",()=>({authorityEnrolmentEnabled:()=>true}));
const invitation={enrolment_id:"item",invitation_token:"a".repeat(64),expires_at:"2099-01-01T00:00:00Z"};
const row={id:"item",status:"invited",guardian_email:"guardian@example.test",expires_at:invitation.expires_at};
function setup(){
  vi.stubEnv("RESEND_API_KEY","test");
  vi.stubEnv("FROM_EMAIL","test@example.test");
  vi.stubEnv("VERCEL_ENV","production");
  const request=vi.fn().mockResolvedValue(Response.json({id:"receipt"}));
  vi.stubGlobal("fetch",request);
  return request;
}
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()});
it("binds the invitation to its current register recipient",async()=>{
  const request=setup();
  expect(await sendInvitation(invitation,[row])).toBe("accepted");
  const body=JSON.parse(request.mock.calls[0][1].body);
  expect(body.to).toEqual([row.guardian_email]);
  const url = "https://www.mylearna.com/authority-service/access#invite=" + invitation.invitation_token;
  expect(body.text).toContain(url);
  expect(body.html).toContain('href="' + url + '"');
  expect(body.text).not.toContain(row.guardian_email);
});
it("does not post with a wrong, stale or already claimed recipient or in preview",async()=>{
  const request=setup();
  for(const change of [{status:"active"},{id:"other"},{expires_at:"2001-01-01"},{guardian_email:"a@b.test,c@d.test"}]){
    expect(await sendInvitation(invitation,[{...row,...change}])).toBe("unavailable");
  }
  vi.stubEnv("VERCEL_ENV","preview");
  expect(await sendInvitation(invitation,[row])).toBe("unavailable");
  expect(request).not.toHaveBeenCalled();
});
it("never asserts delivery after provider failure",async()=>{
  const request=setup();
  request.mockRejectedValueOnce(new Error("transport failed"));
  expect(await sendInvitation(invitation,[row])).toBe("unconfirmed");
});
