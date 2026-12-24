import { afterEach, describe, expect, it, vi } from "vitest";
const current = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/serverRouteAuth",()=>({getAuthenticatedRouteUser:current}));
vi.mock("@/lib/supabaseClient",()=>({MISSING_PUBLIC_SUPABASE_ENV_MESSAGE:"Missing"}));
vi.mock("@/app/components/PublicSiteShell",()=>({default:"paused-shell"}));
vi.mock("@/app/components/EmailAuthPage",()=>({default:"entry-form"}));
vi.mock("@/app/lib/publicMetadata",()=>({buildPublicMetadata:()=>({})}));
vi.mock("next/navigation",()=>({redirect:(path:string)=>{throw new Error("redirect "+path)}}));
import SignupPage from "./page";
describe("manual launch control",()=>{
  afterEach(()=>{vi.unstubAllEnvs();current.mockReset()});
  it.each([undefined,"","true","closed","OPEN","open"])("defaults closed and requires exact activation %s",async value=>{
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION",value);
    current.mockResolvedValue(null);
    const page=await SignupPage();
    expect(page.type).toBe(value==="open"?"entry-form":"paused-shell");
    if(value==="open")expect(page.props.mode).toBe("signup");
  });
  it.each(["open","closed"])("routes returning families to Profile when %s",async value=>{
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION",value);
    current.mockResolvedValue({id:"fictional"});
    await expect(SignupPage()).rejects.toThrow("redirect /my-profile");
  });
});
