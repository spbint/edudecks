import {it,expect,vi,afterEach,beforeEach} from "vitest";
import {GET,POST} from "./route";
const rpc=vi.hoisted(()=>vi.fn());const user=vi.hoisted(()=>vi.fn());
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({rpc})}));
vi.mock("@/lib/authority-enrolment/feature",()=>({authorityEnrolmentEnabled:()=>true}));
vi.mock("@/lib/auth/serverRouteAuth",()=>({getAuthenticatedRouteUser:user}));
const key="32111111-1111-4111-8111-111111111111";
const send=vi.fn();
const address="https://www.mylearna.com/api/authority-service/notifications";
const post=()=>POST(new Request(address,{method:"POST",headers:{origin:"https://www.mylearna.com","content-type":"application/json"},body:JSON.stringify({key,email:"wrong@example.test"})}));
beforeEach(()=>{
 vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("RESEND_API_KEY","mock");vi.stubEnv("FROM_EMAIL","team@example.test");
 vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY","public");vi.stubEnv("AUTHORITY_NOTIFICATION_SECRET","worker-secret");vi.stubEnv("CRON_SECRET","mock");
 vi.stubGlobal("fetch",send);user.mockResolvedValue({id:"user"});
});
afterEach(()=>{vi.resetAllMocks();vi.unstubAllGlobals();vi.unstubAllEnvs()});
it("denies unsigned ticks and unauthenticated triggers",async()=>{
 expect((await GET(new Request(address))).status).toBe(403);
 user.mockResolvedValue(null);expect((await post()).status).toBe(403);
 expect(rpc).not.toHaveBeenCalled();
});
it("leaves failed sends unacknowledged",async()=>{
 rpc.mockResolvedValueOnce({data:[{id:"job",kind:"reply",email:"officer@example.test"}]});
 send.mockResolvedValue(new Response(null,{status:429}));
 expect((await post()).status).toBe(503);
 expect(rpc).toHaveBeenCalledTimes(1);
});
it.each(["request","submit","question","reply","record","reminder","overdue","escalation"])("sends a minimal %s notice using only the database recipient",async kind=>{
 rpc.mockResolvedValueOnce({data:[{id:"job",kind,email:"recipient@example.test",learner:"PRIVATE"}]}).mockResolvedValueOnce({});
 send.mockResolvedValue(Response.json({id:"provider"}));
 expect((await post()).status).toBe(204);
 const req=send.mock.calls[0][1];
 expect(req.headers["Idempotency-Key"]).toBe("review-job");
 expect(JSON.parse(req.body).to).toEqual(["recipient@example.test"]);
 expect(req.body).not.toMatch(/worker-secret|PRIVATE|wrong@example|undefined/);
 expect(req.body).toContain("https://www.mylearna.com/authority-service/review");
 expect(rpc).toHaveBeenLastCalledWith("authority_review_mail_job",{p_id:"job",p_operation:"ack",p_secret:"worker-secret"});
});
it("accepts a scheduled run only in the enabled environment",async()=>{
 const tick=()=>GET(new Request(address,{headers:{authorization:"Bearer mock"}}));
 rpc.mockResolvedValue({data:[]});expect((await tick()).status).toBe(204);
 expect(rpc).toHaveBeenCalledWith("authority_review_mail_job",{p_operation:"dispatch",p_id:null,p_secret:"worker-secret"});
 vi.stubEnv("VERCEL_ENV","preview");expect((await tick()).status).toBe(403);
});

it.each([["https://mylearna.com",204],["https://mylearna.com.example.test",403]] as const)("checks pilot origin %s",async(origin,code)=>{
 rpc.mockResolvedValueOnce({data:[]});
 expect((await POST(new Request(address,{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({key})}))).status).toBe(code);
});
it("never falls back to a database admin key",async()=>{
 vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","unused");vi.stubEnv("AUTHORITY_NOTIFICATION_SECRET","");
 expect((await post()).status).toBe(503);
 expect(rpc).not.toHaveBeenCalled();
});
