import test from "node:test";
import assert from "node:assert/strict";
import {matches,rank,coverageByArea,exclude,packet,periodIssue} from "../../app/authority-service/evidenceMap.ts";
const today="2027-03-01", period={start:"2027-02-01",end:"2027-02-28"};
const sample={id:"x",title:"An experiment",body:"We measured germination and drew graphs for a science report.",observed_on:period.start,updated_at:"2027-02-02T04:18:00Z"};
const areas=["Mathematics","Science","English"].map(area=>({area,status:"required"}));
test("one example maps to two areas with supporting terms",()=>{
 const result=rank(sample,"Mathematics",[]);
 assert.deepEqual(result.hits.map(h=>h.area),["Mathematics","Science"]);
 assert.deepEqual(result.hits[0].found,["measured","graphs"]);
 assert.equal(result.related.length,1);
 assert.ok(result.score>rank(sample,"Music",[]).score);
 assert.equal(matches("earth cartography partnership").length,0);
});
test("exempt areas cannot be suggested or counted as gaps",()=>{
 const result=rank(sample,"Science",["Science"]);
 assert.deepEqual(result.hits.map(h=>h.area),["Mathematics"]);
 assert.deepEqual(result.overlap,[]);
 const rows=coverageByArea([areas[0],{...areas[1],status:"outside"},areas[2]],[],[],[sample]);
 assert.deepEqual(rows.map(x=>x.state),["suggested","exempt","missing"]);
});
test("guardian corrections override suggestions and count each source once",()=>{
 const picked={...sample,areas:["English","Science"]};
 assert.deepEqual(coverageByArea(areas,[picked],[],[]).map(x=>x.count),[0,1,1]);
 assert.equal(packet([picked],"Reviewed",true).samples.length,1);
 assert.equal(coverageByArea(areas,[],[sample],[])[0].state,"submitted");
});
test("observation dates include endpoints; plans, reports and future work stay separate",()=>{
 for(const observed_on of [period.start,period.end])assert.equal(periodIssue({...sample,observed_on},today,period),"");
 for(const observed_on of ["2027-01-31","2027-03-01","2027-04-01"])assert.ok(periodIssue({...sample,observed_on},today,period));
 for(const body of ["Calendar · planned only","Reviewed PDF"])assert.ok(periodIssue({...sample,body},today,period));
});
test("detects edited sources and repeated same-date observations",()=>{
 assert.ok(exclude(sample,today,period,["x"],[]));
 assert.ok(exclude(sample,today,period,[],[{...sample,body:sample.body.toUpperCase()}]));
 assert.equal(exclude(sample,today,period,[],[{...sample,observed_on:period.end}]),"");
});
test("packet only includes reviewed text, date and source revision; area labels opt in",()=>{
 const selected={...sample,areas:["Science"],body:"Edited",reflection:"private",photo:"private",notes:"private"};
 const draft=packet([selected],"Statement",false);
 assert.deepEqual(draft,{sources:[{id:"ex",updatedAt:sample.updated_at}],statement:"Statement",samples:[{title:sample.title,body:"Edited",observed_on:sample.observed_on}]});
 assert.match(packet([selected],"Statement",true).statement,/Example 1 · Science/);
});
