import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {exceptions,exceptionFor,releaseReview} from "../../app/authority-service/review/legislativeExceptions.ts";

test("exact 4.8P.10 outstanding scope and evidence classes",()=>{
 const sql=readFileSync(new URL("../../supabase/migrations/20261222090000_governance_statutory_review.sql",import.meta.url),"utf8");
 const prior=JSON.parse(sql.split("$checks$")[1]).filter(x=>x.level!=="Text");
 const keys=xs=>xs.flatMap(x=>x.ids.map(id=>[x.region,id,x.level].join("/"))).sort();
 assert.deepEqual(keys(exceptions),keys(prior));
 assert.equal(new Set(keys(exceptions)).size,54);
 assert.equal(new Set(exceptions.map(x=>x.region)).size,9);
 for(const row of exceptions)for(const id of row.ids){
  const x=exceptionFor(row.region,id,1);
  assert.ok(x.position&&x.verify&&x.links.length&&x.links.every(u=>new URL(u).protocol==="https:"));
  assert.equal(exceptionFor(row.region,id,2),undefined);
 }
});
test("grade boundaries, route safeguards and unknown rules",()=>{
 for(let g=1;g<=12;g++)assert.ok(exceptionFor("US-NY","hours_"+g,1).position.includes(g<7?"900":"990"));
 assert.match(exceptionFor("US-NV","renew",1).position,/must not/);
 assert.match(exceptionFor("US-TN","duplicate",1).position,/Do not/);
 assert.equal(exceptionFor("US-NY","hours_13",1),undefined);
});
test("no release with partial, changed or signed records",()=>{
 const a={revision:1,stage:"Peer reviewed",fresh:true,holds:[],refs:[{changed:false}],failures:0,signed:true,firstSigned:"one",recorded:"two",dossier:{initial:{}}};
 for(const change of [{signed:false},{stage:"Second review"},{fresh:false},{holds:["gap"]},{refs:[{changed:true}]},{revision:2},{firstSigned:null},{dossier:{}},{failures:1},{refs:[]}]){
  const r=releaseReview("US-CA",{...a,...change},[]);
  assert.ok(r.reasons.length);assert.equal(r.releaseAllowed,false);
 }
 for(const manual of [undefined,[{ids:["initial"]}],[]]){
  const r=releaseReview("US-CA",a,manual);
  assert.equal(r.releaseAllowed,false);
  assert.equal(r.reasons.length,manual?.length===0?0:1);
 }
 assert.equal(releaseReview("US-HI",a,[]),null);
});

test("an empty queue and a signed snapshot cannot close an outstanding source",()=>{
 for(const region of ["US-AL","US-NY","US-WI"]){
  const ids=exceptions.filter(r=>r.region===region).flatMap(r=>r.ids);
  const a={revision:1,stage:"Peer reviewed",fresh:true,holds:[],refs:[{changed:false}],failures:0,
   signed:true,firstSigned:"first",recorded:"second",dossier:Object.fromEntries(ids.map(id=>[id,{}]))};
  const result=releaseReview(region,a,[]);
  assert.equal(result.gap.region,region);
  assert.deepEqual(result.reasons,[result.gap.need]);
  assert.ok(result.gap.links.every(([,u])=>new URL(u).protocol==="https:"));
  assert.equal(result.releaseAllowed,false);
 }
});
