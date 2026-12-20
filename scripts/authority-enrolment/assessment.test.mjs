import test from "node:test";
import assert from "node:assert/strict";
import {analyse,cycles,advice,compare} from "../../app/authority-service/assessment.ts";
import * as tools from "../../app/authority-service/evidenceMap.ts";
import {runScopedReview} from "../../app/authority-service/workspace.ts";
const today="2027-03-05";
const sample={title:"Germination experiment",body:"We measured the shoots over time and plotted graphs.",observed_on:"2027-02-28"};
const req={count:2,student:true,parent:true,start:"2027-02-01",end:"2027-02-28"};
const request=(version=1,focus="Mathematics")=>({version,action:"request",data:{focus}});
const submit=(samples,version=2)=>({version,action:"submit",data:{samples,statement:"Parent reflection: Improved accuracy."}});
const cycle=(samples,extra=[],files={})=>analyse(cycles([request(),submit(samples),...extra],()=>req)[0],files,today,tools);
const ctx={profile:"AU-VIC",projection:{coverage:[{area:"Mathematics",status:"required"},{area:"Science",status:"required"}],arrangements:[]}};
test("cross-curricular evidence maps to both areas with one distinct observation",()=>{
 const a=cycle([sample]);
 assert.equal(a.remaining,1);
 assert.deepEqual(advice(a,ctx,tools).groups.map(x=>x.refs),[["R2.1"],["R2.1"]]);
 assert.equal(a.focused.length,1);
 assert.equal(a.parent,true);
 assert.equal(a.student,false);
 assert.equal(a.outcome,undefined);
});
test("repeated, future, planned, report and out-of-range work cannot inflate counts",()=>{
 const a=cycle([sample,{...sample,title:"Renamed"},{...sample,observed_on:"2027-03-01"},
  {...sample,observed_on:"2027-04-01"},{...sample,body:"Reviewed PDF"},{...sample,body:"Calendar · planned only"}]);
 assert.equal(a.eligible.length,1);
 assert.equal(a.samples.filter(x=>x.issue).length,5);
 assert.equal(a.manual,true);
});
test("current replies complete the count and reflection checks",()=>{
 const a=cycle([sample],[{action:"reply",version:4,data:{text:"Learner reflection: It made sense.",samples:[{...sample,observed_on:req.start}]}}]);
 assert.ok(a.checks.every(x=>x.met));
 assert.equal(a.remaining,0);
});
test("suppress draft requests for exempt focus, alternatives or files requiring inspection",()=>{
 for(const [a,c] of [[cycle([sample]),{projection:{coverage:[{area:"Mathematics",status:"outside"}]}}],
  [cycle([]),{projection:{arrangements:[{kind:"adjustment"}]}}],[cycle([],[],{2:1}),ctx],
  [cycle([]),{profile:"AU-VIC",projection:null}]]){
   assert.deepEqual(advice(a,c,tools).questions,[]);
   assert.ok(advice(a,c,tools).flags.length);
 }
});
test("suggestions use the recorded range and avoid repeating the same question",()=>{
 const q=advice(cycle([sample]),ctx,tools).questions;
 assert.ok(q[0].includes(req.start)&&q[0].includes(req.end));
 assert.ok(q[1].includes("learner reflection"));
 assert.deepEqual(advice(cycle([sample],[{action:"question",version:3,data:{text:q[0]}}]),ctx,tools).questions,q.slice(1));
});
test("separate cycles preserve prior findings and identify changed focus without a progress score",()=>{
 const history=cycles([request(),submit([sample]),{action:"record",version:3,data:{finding:"visit",reason:"Discuss strategy"}},
   request(4,"English"),submit([{...sample,title:"Poetry",body:"Reading and writing a short poem."}],5)],()=>null);
 const [prev,next]=history.map(x=>analyse(x,{},today,tools));
 assert.equal(next.eligible.length,1);
 assert.equal(prev.outcome.finding,"visit");
 assert.equal(next.outcome,undefined);
 assert.deepEqual(next.checks,[]);
 const diff=compare(next,prev);
 assert.equal(diff.sameFocus,false);
 assert.equal(diff.before.ref,"R2.1");
 assert.equal(diff.after.ref,"R5.1");
 assert.deepEqual(diff.added,["English"]);
});
test("only the current assigned office can request assessment actions",async()=>{
 const m={staff_mfa_required:false,authorities:[{id:"A"},{id:"B"}],guardian_enrolments:[{id:"1"}],
 managed_enrolments:[{id:"1",authority_id:"A",can_review:true}]};
 const args={p_enrolment_id:"1",p_authority_id:"B",p_version:2};
 for(const [auth,data,op] of [[null,m,"read"],["B",m,"record"],["A",{...m,staff_mfa_required:true},"question"],["A",m,"approve"]]){
  const r=await runScopedReview(data,auth,"assessment",{...args,p_action:op},()=>assert.fail("Unexpected RPC"));
  assert.equal(r.error.code,"42501");
 }
 await runScopedReview(m,"A","assessment",args,(name,params)=>{
  assert.equal(name,"authority_review_assessment");
  assert.equal(params.p_authority_id,"A");assert.equal(params.p_action,"read");
 });
});
