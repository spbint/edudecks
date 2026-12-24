import { expect, it, vi } from "vitest";
import { supportArea } from "./supportPage";
import { submitReportProblem } from "@/app/components/clean/feedback/reportProblemClient";

it("keeps only recognised product areas", () => {
  expect(supportArea("/my-reports/private?learner_id=fictional#title")).toBe("/my-reports");
  expect(supportArea("/my-profile?email=private")).toBe("/my-profile");
  expect(supportArea("/my-day#name")).toBe("/my-day");
  expect(supportArea("/private/person")).toBe("Other");
  expect(supportArea(null)).toBe("Other");
});

it("sends no automatic family identifiers or raw URLs in support context", async () => {
  const send = vi.fn(async (_url: string, _options: RequestInit) => new Response('{"ok":true}'));
  vi.stubGlobal("fetch", send);
  try {
    await submitReportProblem({type:"page",category:"Other",message:"Fictional test",context:{Route:"/my-reports?learner_id=fictional",URL:"https://example.invalid/secret",Browser:"Example", Page:"Learner name"}});
    expect(send).toHaveBeenCalledOnce();
    expect(JSON.parse(String(send.mock.calls[0][1].body)).context).toEqual({Route:"/my-reports"});
  } finally { vi.unstubAllGlobals(); }
});
