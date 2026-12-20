import test from "node:test";
import assert from "node:assert/strict";
import {tasks,progress,ordered} from "../../app/authority-service/family.ts";

const today="2027-02-01";
const make=(file={},evidence={},extra={})=>({
 file:{name:"Learner",version:1,phase:"open",pending:"apply",...file},
 evidence:{state:"new",...evidence},guide:null,replies:[],unacknowledged:0,...extra
});
test("recorded work remains available without a mapped jurisdiction",()=>{
 const item=make({version:0,pending:null},{state:"waiting",due:"2027-01-31"});
 assert.deepEqual(tasks(item,today).map(t=>t.to),["queue","registrations"]);
 assert.equal(progress(item).filter(x=>x.done).length,0);
});
test("a follow-up never inherits the original due date",()=>{
 const item=make({},{state:"asked",due:"2027-01-01"});
 assert.equal(tasks(item,today)[0].date,undefined);
 assert.deepEqual(progress(item).map(x=>x.done),[true,true,false]);
});
test("a pending renewal does not create a second renewal task",()=>{
 const item=make({outcome:"approve",pending:"renew",expiry:"2027-02-05"},{state:"ready"});
 assert.deepEqual(tasks(item,today),[]);
 assert.equal(progress(item).length,3);
});
test("renewal reminder uses the inclusive 30-day boundary",()=>{
 const item=make({pending:null,outcome:"approve",expiry:"2027-03-03"});
 assert.equal(tasks(item,today).length,1);
 assert.equal(tasks(item,"2027-01-31").length,0);
});
test("registration pause leaves separate evidence and correspondence visible",()=>{
 for(const phase of ["suspended","closed"]){
  const item=make({phase,intervention:"intervene",deadline:today},{state:"waiting"},{replies:[today]});
  assert.deepEqual(tasks(item,today).map(t=>t.to),["messages","queue"]);
 }
});
test("acknowledging messages and responding are distinct steps",()=>{
 const item=make({intervention:"respond"},{},{replies:["2027-02-05",today],unacknowledged:2});
 assert.deepEqual(tasks(item,today).map(t=>t.rank),[1,2,3]);
});
test("overdue learners sort first with no transfer between siblings",()=>{
 const a=make({name:"A"},{},{guide:{projection:{arrangements:[{}]}}});
 const b=make({name:"B",intervention:"intervene",deadline:"2027-01-31"});
 const rows=ordered({today,items:[a,b]});
 assert.equal(rows[0].item.file.name,"B");
 assert.equal(rows[1].actions.length,0);
 assert.equal(rows[0].item.guide,null);
});
