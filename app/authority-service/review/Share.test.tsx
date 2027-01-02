// @vitest-environment jsdom
import React from "react";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import Share from "./Share";
import {choices,type Source} from "./selection";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabaseClient",()=>({supabase:{rpc}}));
vi.mock("@/lib/authority-enrolment/review-backend",()=>({reviewBackend:true,liveBackend:false}));
const row={id:"request",role:"guardian",state:"waiting",authority:"Test office",learner:"Sky"};
const entry={id:"item",updatedAt:"2026-12-01T12:00Z",familyId:"home",learnerId:"sky",includeInPortfolio:true,title:"Fractions",whatHappened:"Cut a pie",observedOn:"2026-12-01",reflection:"Parent note: PRIVATE\nLearner reflection: I made quarters\nSource: Learning Moment"};
const source={family:"home",learner:"sky",entries:[{evidence:entry}],
  calendar:[{id:"plan",updatedAt:"2026-12-02T12:00Z",familyId:"home",learnerId:"sky",title:"Cooking",plannedDate:"2026-12-02"}]} as unknown as Source;
beforeEach(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true};
  HTMLDialogElement.prototype.close=function(){this.open=false};
  rpc.mockImplementation(async(name:string)=>({data:({
    authority_review_queue:[row,{...row,role:"officer",learner:"Officer only"}],
    authority_review_read:{...row,version:2,events:[]},authority_review_learners:[{id:"sky",label:"Sky"}]
  } as Record<string,unknown>)[name]}));
});
afterEach(()=>{cleanup();rpc.mockReset()});
it("excludes shared records, other families and unrelated learners",()=>{
  const entries=[{participantLearnerCount:2},{participantLearnerIds:["sky","sibling"]},{familyId:"other"},{learnerId:"other"},{includeInPortfolio:false}].map(v=>({evidence:{...entry,...v}}));
  expect(choices({...source,entries} as unknown as Source,"sky").map(x=>x.title)).toEqual(["Cooking"]);
  expect(choices(source,"other")).toEqual([]);
});
async function choose(){
  render(<Share {...source}/>);
  fireEvent.click(await screen.findByText("Submit to Authority"));
  expect(screen.queryByText(/Officer only/)).toBeNull();
  fireEvent.change(screen.getByLabelText(/Choose the authority/),{target:{value:"request"}});
  fireEvent.change(await screen.findByLabelText(/Matching Homeschool/),{target:{value:"sky"}});
  fireEvent.click(screen.getByLabelText(/Fractions/));
  fireEvent.click(screen.getByLabelText(/Cooking/));
  fireEvent.click(screen.getByLabelText(/Include student/));
  fireEvent.change(screen.getByLabelText(/Your statement/),{target:{value:"Progress"}});
  fireEvent.click(screen.getByText("Preview submission"));
  await screen.findByText("What the officer will receive");
  expect(rpc.mock.calls.some(c=>c[0]==="authority_review_share")).toBe(false);
}
it("sends only previewed material after confirmation, distinguishes plans and omits private reflections",async()=>{
  await choose();
  fireEvent.click(screen.getByLabelText(/I confirm/));
  fireEvent.click(screen.getByText("Send to authority"));
  await screen.findByText("Evidence submitted");
  const input=rpc.mock.calls.find(c=>c[0]==="authority_review_share")?.[1];
  expect(input.p_samples[0].body).toContain("planned only");
  expect(input.p_samples[1].body).toContain("I made quarters");
  expect(JSON.stringify(input)).not.toContain("PRIVATE");
  expect(input.p_child).toBe("sky");
  expect(input.p_sources).toEqual([{id:"cplan",updatedAt:"2026-12-02T12:00Z"},{id:"eitem",updatedAt:"2026-12-01T12:00Z"}]);
  expect(input.p_version).toBe(2);
});
it("stops if the learner is no longer available",async()=>{
  await choose();
  rpc.mockResolvedValueOnce({data:[]});
  fireEvent.click(screen.getByLabelText(/I confirm/));
  fireEvent.click(screen.getByText("Send to authority"));
  await waitFor(()=>expect(screen.getByRole("alert")).toBeTruthy());
  expect(rpc.mock.calls.some(c=>c[0]==="authority_review_share")).toBe(false);
});
it("labels a calendar date and a later check-off separately in a confirmed submission",async()=>{
 const calendar=source.calendar!.map(row=>({...row,completedAt:"2026-12-06T03:16:00Z"}));
 render(<Share {...source} calendar={calendar}/>);
 fireEvent.click(await screen.findByText("Submit to Authority"));
 fireEvent.change(screen.getByLabelText(/Choose the authority/),{target:{value:"request"}});
 fireEvent.change(await screen.findByLabelText(/Matching Homeschool/),{target:{value:"sky"}});
 fireEvent.click(screen.getByLabelText(/Cooking/));
 fireEvent.change(screen.getByLabelText(/Your statement/),{target:{value:"Our plan"}});
 fireEvent.click(screen.getByText("Preview submission"));
 await screen.findByText("What the officer will receive");
 expect(screen.getByText(/without confirming attendance/)).toBeTruthy();
 expect(rpc.mock.calls.some(c=>c[0]==="authority_review_share")).toBe(false);
 fireEvent.click(screen.getByLabelText(/I confirm/));
 fireEvent.click(screen.getByText("Send to authority"));
 await screen.findByText("Evidence submitted");
 const sample=rpc.mock.calls.find(c=>c[0]==="authority_review_share")?.[1].p_samples[0];
 expect(sample.observed_on).toBe("2026-12-02");
 expect(sample.body).toContain("planned for 2026-12-02 · checked off 2026-12-06 UTC");
 expect(sample.body).not.toContain("03:16");
});
