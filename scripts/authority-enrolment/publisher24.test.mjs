import {test} from "node:test";
import assert from "node:assert/strict";
import {evidence,inspectReference} from "../../supabase/functions/governance-watch/evidence.mjs";
const sources=[
  {
    "source_id": "AU-NT-KB",
    "jurisdiction": "AU-NT",
    "url": "https://service.nt.gov.au/services/education-training/apply-home-education",
    "version": 2
  },
  {
    "source_id": "AU-NT-PROGRAM-KB",
    "jurisdiction": "AU-NT",
    "url": "https://nt.gov.au/learning/primary-and-secondary-students/home-education",
    "version": 1
  },
  {
    "source_id": "AU-SA-KB",
    "jurisdiction": "AU-SA",
    "url": "https://www.education.sa.gov.au/students/curriculum-and-learning/home-education",
    "version": 2
  },
  {
    "source_id": "GB-NIR-KB",
    "jurisdiction": "GB-NIR",
    "url": "https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home",
    "version": 2
  },
  {
    "source_id": "US-HI-FILING-KB",
    "jurisdiction": "US-HI",
    "url": "https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf",
    "version": 1
  }
];
test("Supporting documents require the registered source, address and edition",async()=>{
 for(const delta of [{version:99},{url:"https://example.org/"},{jurisdiction:"US-X"},{source_id:"other"}]){
  const res=await evidence(sources.map(s=>({...s,...delta})),()=>assert.fail());
  assert.deepEqual(res,[]);
 }
 for(const s of sources)assert.equal((await inspectReference(s)).detail,"Unapproved address");
});
test("Differences stay diagnostic and shared Act requests are deduplicated",async()=>{
 const calls=[];
 const results=await evidence(sources,async (url,options)=>{
  calls.push([url,options.redirect]);
  return new Response("%PDF-1.7\n"+"x".repeat(20000)+"\n%%EOF",{headers:{"content-type":"application/pdf"}});
 },true);
 assert.ok(calls.every(([,mode])=>mode==="error"));
 assert.equal(calls.filter(([url])=>url.includes("11772")).length,1);
 assert.equal(results.filter(r=>r.comparison==="Edition differs").length,5);
 assert.ok(results.every(r=>!r.digest&&!r.body));
 assert.equal(results.find(r=>r.page?.includes("form-sa1")).status,"Unexpected format");
});
