import {it,expect} from "vitest";
import {actions,reminders,type FileSummary} from "./registration";
const f:FileSummary={id:"fixture",name:"QA",authority:"Test",invited:false,version:6,phase:"open",check_due:"2027-01-07",pending:"renew",outcome:"conditional",expiry:"2027-01-14",intervention:null,deadline:null};
it("blocks the decision until verified",()=>expect(actions(f,"registrar")).toEqual(["intervene","verify"]));
it("shows the due date independently of expiry",()=>expect(reminders(f,"2026-12-24")[0]).toContain("7 January 2027"));
for(const role of ["guardian","officer"] as const)it(role+" cannot verify or decide",()=>expect(actions(f,role).filter(a=>["verify","approve","conditional"].includes(a))).toEqual([]));
for(const intervention of ["intervene","respond"] as const)it(intervention+" blocks verification",()=>expect(actions({...f,intervention},"registrar")).toEqual(["resolve"]));
for(const phase of ["suspended","closed"] as const)it(phase+" prevents changes",()=>expect(actions({...f,phase},"registrar")).toEqual([]));
it("requires known check state",()=>expect(actions({...f,check_due:undefined},"registrar")).toEqual(["intervene"]));
it("allows a decision after verification",()=>expect(actions({...f,check_due:null},"registrar")).toEqual(["intervene","approve","conditional"]));
it("does not require renewal before verification",()=>expect(actions({...f,pending:null},"registrar")).toContain("verify"));

import {timeline,type CaseRecord} from "./caseRecord";
it("labels condition checks in the case timeline",()=>{
 const record={enrolment:[],registration:[{action:"verify",occurred:"2026-12-24T00:00Z",capacity:"registrar",message:"Checked",seq:7}]} as unknown as CaseRecord;
 expect(timeline(record)[0].label).toBe("Conditions verified");
});
