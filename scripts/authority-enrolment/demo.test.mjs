import test from "node:test";
import assert from "node:assert/strict";
import {learners,scenes,snapshot} from "../../app/authority-service/review/demo/scenario.ts";

test("workload reconciles to the register at every step",()=>{
 for(let i=0;i<=scenes.length;i++){
  const d=snapshot(i);
  assert.equal(d.workload.reduce((n,o)=>n+o.total,0),learners.length);
  assert.equal(d.open,d.cases.filter(c=>c.status!=="Current").length);
  assert.equal(d.cases.flatMap(c=>c.events).length,i);
  if(i>0)assert.equal(d.cases[scenes[i-1].id].status,scenes[i-1].next);
 }
});
test("decisions stay with the registrar, intervention stays open through response",()=>{
 assert.deepEqual(scenes.filter(s=>s.action.startsWith("Approve")).map(s=>s.role),["Registrar","Registrar"]);
 assert.deepEqual(scenes.map((_,i)=>snapshot(i+1).decisions),[2,1,1,1,1,1,1,2,1]);
 assert.equal(snapshot(6).interventions,1);
 assert.equal(snapshot(7).interventions,0);
 assert.equal(snapshot(8).renewals,2);
 assert.equal(snapshot(9).renewals,1);
});
test("the simulation can rewind without mutating its starting records",()=>{
 const start=snapshot(0);
 assert.equal(start.open,7);
 assert.equal(snapshot(scenes.length).open,3);
 assert.deepEqual(snapshot(0),start);
 assert.equal(snapshot(1).cases[0].status,"Application");
});
