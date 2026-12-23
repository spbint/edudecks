import test from "node:test";
import assert from "node:assert/strict";
import {visible,workloads,explain,nextCheck,isOpen} from "../../app/authority-service/monitoring.ts";
const one={name:"First",id:"1",officer:"a",mine:true,signals:[{kind:"assessment",days:-10,owner:"officer"}],priority:3,stage:"support"};
const two={name:"Second",id:"2",officer:"b",mine:false,signals:[{kind:"evidence",days:-8,owner:"family"}],priority:3,stage:"resolve"};
const three={name:"Third",id:"3",officer:"a",mine:true,signals:[{kind:"late_cycles",count:2,owner:"officer"}],priority:2,stage:"none"};
const cases=[three,two,one];
test("priority and time order preserve independent family and staff queues",()=>{
 assert.deepEqual(visible(cases,"all","",""),[one,two,three]);
 assert.deepEqual(visible(cases,"family","",""),[two]);
 assert.deepEqual(visible(cases,"staff","",""),[one,three]);
 assert.deepEqual(visible(cases,"repeat","",""),[three]);
 assert.deepEqual(visible(cases,"all","a","ASSESS"),[one]);
 assert.equal(cases[0],three);
});
test("closing internal support leaves a separate outstanding deadline",()=>{
 assert.equal(isOpen(two),false);
 assert.deepEqual(visible(cases,"plans","",""),[one]);
 assert.equal(visible(cases,"3","","").length,2);
});
test("workloads count cases once and retain unassigned and idle staff",()=>{
 const team=workloads({cases,team:[{id:"a",name:"A"},{id:"c",name:"C"}]});
 assert.deepEqual(team.map(x=>[x.id,x.count,x.priority,x.plans]),[["a",2,1,1],["b",1,1,0],["c",0,0,0]]);
 assert.equal(team[1].eligible,false);
});
test("reassessment clocks and lookback explanations remain distinct",()=>{
 const b={zone:"Australia/Melbourne",policy:{window:120}};
 const x={due:"2027-01-01",days:0,count:2};
 assert.match(explain({...x,kind:"reassessment"},b),/Australia\/Melbourne · today/);
 assert.match(explain({...x,kind:"message"},b),/UTC · today/);
 assert.match(explain(three.signals[0],b),/2 in 120 days/);
});
test("referrals and staff backlog keep their own follow-up guidance",()=>{
 assert.match(nextCheck(one),/staff review/);
 assert.match(nextCheck({...one,stage:"refer"}),/Registrar review/);
 assert.match(nextCheck(three),/alone does not establish/);
});
