import test from "node:test";
import assert from "node:assert/strict";
import {packet} from "../../app/authority-service/evidenceMap.ts";
const chosen=[{id:"1",title:"Garden",body:"Measured seedling growth.",observed_on:"2026-12-19",updated_at:"2026-12-19T02:00:00Z",
 areas:["Science","Mathematics"],purposes:["Annual progress","Next program planning","Annual progress","Unlisted"]}];
const eligible=["Annual progress","Next program planning"];
test("Evidence purposes are private by default, independently of area labels",()=>{
 const result=packet(chosen,"Observation",true,eligible);
 assert.equal(result.statement,"Observation\nExample 1 · Science, Mathematics");
 assert.equal(JSON.stringify(result).includes("Annual progress"),false);
});
test("Multiple permitted purposes use one sample, one origin and one occurrence per label",()=>{
 const result=packet(chosen,"Observation",false,eligible,true);
 assert.equal(result.statement,"Observation\nExample 1 supports · Annual progress, Next program planning");
 assert.equal(result.samples.length,1);
 assert.equal(result.sources.length,1);
 assert.deepEqual(Object.keys(result.samples[0]).sort(),["body","observed_on","title"]);
});
test("A changed scenario removes a previously selected purpose from the preview",()=>{
 const result=packet(chosen,"Observation",false,["Annual progress"],true);
 assert.equal(result.statement,"Observation\nExample 1 supports · Annual progress");
 assert.equal(packet(chosen,"Observation",false,[],true).statement,"Observation");
});
