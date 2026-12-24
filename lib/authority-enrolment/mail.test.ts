import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks=vi.hoisted(() => ({rpc:vi.fn(),invite:vi.fn(),otp:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@supabase/supabase-js",()=>({
  createClient: () => ({rpc:mocks.rpc,auth:{admin:{inviteUserByEmail:mocks.invite},signInWithOtp:mocks.otp}}),
}));
import { dispatchAuthorityMail } from "./mail.server";
const email="guardian@example.org";
const invitationToken="b".repeat(64);

describe("authority account mail",()=>{
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(()=>{
    vi.stubEnv("VERCEL_GIT_COMMIT_REF","test-mail");
    vi.stubEnv("AUTHORITY_PILOT_MAIL_SECRET",undefined);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://mock.example.invalid");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY","mock-anon");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","mock-service");
    vi.resetAllMocks();mocks.otp.mockResolvedValue({error:null});mocks.invite.mockResolvedValue({error:null});});
  it("keeps incomplete pilot previews closed",async()=>{
    vi.stubEnv("VERCEL_GIT_COMMIT_REF","codex/authority-led-enrolment");
    await expect(dispatchAuthorityMail({email,invitationToken})).rejects.toThrow("Authority pilot mail is not configured.");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.invite).not.toHaveBeenCalled();
    expect(mocks.otp).not.toHaveBeenCalled();
  });
  it("uses an authority invitation only for a reserved, nominated new identity", async()=>{
    mocks.rpc.mockResolvedValue({data:"invite",error:null});
    await dispatchAuthorityMail({email,invitationToken});
    expect(mocks.rpc).toHaveBeenCalledWith("authority_reserve_signin",{p_email:email,p_token:invitationToken});
    expect(mocks.invite).toHaveBeenCalledExactlyOnceWith(email);
    expect(mocks.otp).not.toHaveBeenCalled();
  });
  it("signs in an existing identity without creating another user", async()=>{
    mocks.rpc.mockResolvedValue({data:"existing",error:null});
    await dispatchAuthorityMail({email,invitationToken:null});
    expect(mocks.otp).toHaveBeenCalledExactlyOnceWith({email,options:{shouldCreateUser:false}});
    expect(mocks.invite).not.toHaveBeenCalled();
  });
  it("recovers when the same verified identity was just registered", async()=>{
    mocks.rpc.mockResolvedValue({data:"invite",error:null});
    mocks.invite.mockResolvedValue({error:{code:"email_exists"}});
    await dispatchAuthorityMail({email,invitationToken});
    expect(mocks.otp).toHaveBeenCalledExactlyOnceWith({email,options:{shouldCreateUser:false}});
  });
  it("sends nothing after a rejected reservation or a missing invite", async()=>{
    mocks.rpc.mockResolvedValueOnce({data:null,error:null}).mockResolvedValueOnce({data:"invite",error:null});
    await dispatchAuthorityMail({email,invitationToken});
    await dispatchAuthorityMail({email,invitationToken:null});
    expect(mocks.otp).not.toHaveBeenCalled();
    expect(mocks.invite).not.toHaveBeenCalled();
  });
  it("does not fall back to open signup on delivery or database errors", async()=>{
    mocks.rpc.mockResolvedValueOnce({data:"invite",error:null}).mockResolvedValueOnce({data:null,error:{}});
    mocks.invite.mockResolvedValue({error:{code:"over_email_send_rate_limit"}});
    await expect(dispatchAuthorityMail({email,invitationToken})).rejects.toThrow("invitation delivery unavailable");
    await expect(dispatchAuthorityMail({email,invitationToken})).rejects.toThrow("eligibility unavailable");
    expect(mocks.otp).not.toHaveBeenCalled();
  });
});
