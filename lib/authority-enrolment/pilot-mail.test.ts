import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { randomBytes, createHash } from "node:crypto";
import { handler } from "../../supabase/functions/authority-pilot-mail/index.js";
import { dispatchAuthorityMail, mailConfigurationReady, pilotReadiness } from "./mail.server";
vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => { throw new Error("Unexpected credential fallback"); } }));

const root = "https://owvxggviughmpursepof.supabase.co";
const endpoint = root + "/functions/v1/authority-pilot-mail";
const nonce = randomBytes(32).toString("hex");
const pin = createHash("sha256").update(nonce).digest("hex");
const email = "family@example.test";
const token = randomBytes(32).toString("hex");
const active = {email, invitationToken:null};
const invited = {email, invitationToken:token};
const env:Record<string,string> = {SUPABASE_SERVICE_ROLE_KEY:"server-mock", SUPABASE_ANON_KEY:"anon-mock", SUPABASE_URL:root};
const request = (body:unknown=active, headers:Record<string,string>={}) => new Request(endpoint, {
  method:"POST", headers:{"X-Pilot-Secret":nonce,"Content-Type":"application/json", ...headers},
  body:typeof body === "string" ? body : JSON.stringify(body),
});
const send = vi.fn<typeof fetch>();
function call(req:Request, overrides:Partial<Record<string,string>>={}) {
  return handler(req, {send, pin, getEnv:(key:string) => overrides[key] ?? env[key]});
}
function posts() {
  return send.mock.calls.map(([url, init]) => {
    const h = new Headers(init?.headers);
    expect(h.has("x-pilot-secret")).toBe(false);
    expect(init?.redirect).toBe("error");
    expect(init?.credentials).toBe("omit");
    expect(h.get("authorization")).toBe("Bearer " + h.get("apikey"));
    return [url, h.get("apikey"), JSON.parse(String(init?.body))];
  });
}
const reservation=root+"/rest/v1/rpc/authority_reserve_signin";
const inviteURL=root+"/auth/v1/invite";
const otpURL=root+"/auth/v1/otp";

beforeEach(() => {
  send.mockReset();
  vi.stubGlobal("fetch",send);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL",root);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY","anon-mock");
  vi.stubEnv("VERCEL_ENV","preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF","codex/authority-led-enrolment");
  vi.stubEnv("AUTHORITY_PILOT_MAIL_SECRET",nonce);
});
afterEach(() => {vi.unstubAllGlobals();vi.unstubAllEnvs();});

describe("Vercel authority pilot mail",()=>{
  it("sends only the reserved inputs and the independent server credential to the exact preview target",async()=>{
    send.mockResolvedValueOnce(new Response(null,{status:204}));
    expect(mailConfigurationReady()).toBe(true);
    await dispatchAuthorityMail(invited);
    expect(send).toHaveBeenCalledTimes(1);
    const [url,init]=send.mock.calls[0];
    expect(url).toBe(endpoint);
    expect(init?.redirect).toBe("error");
    expect(init?.body).toBe(JSON.stringify(invited));
    expect(init?.headers).toEqual({"Content-Type":"application/json","X-Pilot-Secret":nonce});
  });
  it.each([
    ["VERCEL_ENV","production"],
    ["VERCEL_GIT_COMMIT_REF","main"],
    ["NEXT_PUBLIC_SUPABASE_URL","https://example.test"],
    ["NEXT_PUBLIC_SUPABASE_ANON_KEY",""],
    ["AUTHORITY_PILOT_MAIL_SECRET",""],
    ["AUTHORITY_PILOT_MAIL_SECRET","invalid"],
  ])("fails closed with mismatched %s",async(k,v)=>{
    vi.stubEnv(k,v); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","unrelated");
    expect(mailConfigurationReady()).toBe(false);
    await expect(dispatchAuthorityMail(active)).rejects.toThrow("not configured");
    expect(send).not.toHaveBeenCalled();
  });
  it("treats a wrong status as failure without disclosing the provider response",async()=>{
    send.mockResolvedValueOnce(new Response("provider details",{status:401}));
    await expect(dispatchAuthorityMail(active)).rejects.toThrow(/^Authority pilot mail unavailable\.$/);
  });
});

describe("isolated mail function with the provider replaced by a mock",()=>{
  it("rejects a missing or incorrect shared credential, browser origins, and other projects",async()=>{
    for(const r of [new Request(endpoint),request(active,{"X-Pilot-Secret":""}),request(active,{"X-Pilot-Secret":token}),request(active,{Origin:"https://app.example"})]){
      expect((await call(r)).status).toBe(403);
    }
    expect((await handler(request(),{send, pin:"NOT_CONFIGURED"})).status).toBe(403);
    for(const settings of [{SUPABASE_URL:"https://example.test"},{SUPABASE_SERVICE_ROLE_KEY:""},{SUPABASE_ANON_KEY:""}]){
      expect((await call(request(),settings)).status).toBe(503);
    }
    expect(send).not.toHaveBeenCalled();
  });
  it("rejects malformed, unknown and oversized inputs before reservation",async()=>{
    for(const r of [request(active,{"Content-Type":"text/plain"}),request("not JSON"),request(" ".repeat(2050)+JSON.stringify(active)),request({email:"not valid",invitationToken:null}),request({...active,invitationToken:"bad"}),request({...active,admin:true})]){
      expect((await call(r)).status).toBe(400);
    }
    expect(send).not.toHaveBeenCalled();
  });
  it("uses anon OTP and disables account creation after an existing-account reservation",async()=>{
    send.mockResolvedValueOnce(Response.json("existing")).mockResolvedValueOnce(Response.json({}));
    const res=await call(request());expect(res.status).toBe(204);expect(await res.text()).toBe("");
    expect(posts()).toEqual([[reservation,"server-mock",{p_email:email,p_token:null}],[otpURL,"anon-mock",{email,create_user:false}]]);
  });
  it.each([["invite",invited],["officer_invite",active]] as const)("allows only a reserved %s to call the invitation API",async(mode,body)=>{
    send.mockResolvedValueOnce(Response.json(mode)).mockResolvedValueOnce(Response.json({}));
    expect((await call(request(body))).status).toBe(204);
    expect(posts()).toEqual([[reservation,"server-mock",{p_email:email,p_token:body.invitationToken}],[inviteURL,"server-mock",{email}]]);
  });
  it.each([[null,active],["invite",active],["officer_invite",invited],["unexpected",active]] as const)("sends no mail for an ineligible reservation or mismatched token",async(mode,body)=>{
    send.mockResolvedValueOnce(Response.json(mode));
    expect((await call(request(body))).status).toBe(204);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("keeps a duplicate invite on the no-signup OTP path",async()=>{
    send.mockResolvedValueOnce(Response.json("invite")).mockResolvedValueOnce(Response.json({error_code:"email_exists"},{status:422})).mockResolvedValueOnce(Response.json({}));
    expect((await call(request(invited))).status).toBe(204);
    expect(posts().at(-1)).toEqual([otpURL,"anon-mock",{email,create_user:false}]);
  });
  it("fails closed on a reservation or delivery failure",async()=>{
    send.mockResolvedValueOnce(new Response(null,{status:500}));
    expect((await call(request())).status).toBe(503);expect(send).toHaveBeenCalledTimes(1);
    send.mockResolvedValueOnce(Response.json("invite")).mockResolvedValueOnce(Response.json({error_code:"over_email_send_rate_limit"},{status:429}));
    expect((await call(request(invited))).status).toBe(503);expect(send).toHaveBeenCalledTimes(3);
  });
});

describe("no-delivery readiness check",()=>{
  it("reaches the real reservation interface without a recipient even if a body is supplied",async()=>{
    send.mockResolvedValueOnce(new Response("null",{status:200}));
    expect((await call(request(invited,{"X-Pilot-Check":"ready"}))).status).toBe(204);
    expect(posts()).toEqual([[reservation,"server-mock",{p_email:"",p_token:null}]]);
    expect((await call(request(active,{"X-Pilot-Check":"ready","X-Pilot-Secret":token}))).status).toBe(403);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("checks the active branch, mail and hosted email provider without a message",async()=>{
    send.mockResolvedValueOnce(new Response(null,{status:204})).mockResolvedValueOnce(Response.json({external:{email:true}}));
    expect(await pilotReadiness()).toBe(true);
    expect(send.mock.calls[0][1]?.body).toBeUndefined();
    expect(send.mock.calls[1][0]).toBe(root+"/auth/v1/settings");
    expect(new Headers(send.mock.calls[1][1]?.headers).has("X-Pilot-Secret")).toBe(false);
    vi.stubEnv("VERCEL_ENV","production");
    expect(await pilotReadiness()).toBeNull();
    expect(send).toHaveBeenCalledTimes(2);
  });
});
