import {it, expect, vi} from "vitest";
import {POST} from "./route";
const mail = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@/lib/email/sendSupportReportEmail", () => ({
  sendSupportReportEmail: mail,
  SupportReportEmailConfigurationError: class extends Error {},
}));
it("omits links and identifiers from legacy feedback metadata",async()=>{
  const response = await POST(new Request("https://example.invalid/api/feedback/report-problem",{
    method:"POST",
    body:JSON.stringify({type:"question",category:"Other",message:"Fictional issue",
      context:{Route:"/my-pathways/child123?name=private",URL:"https://example.invalid/abc",Browser:"private","Step ID":"private"}}),
  }));
  expect(response.status).toBe(200);
  expect(mail).toHaveBeenCalledWith({type:"question",category:"Other",message:"Fictional issue",
    context:{Route:"/my-pathways",Timestamp:expect.any(String)}});
});