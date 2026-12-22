import {test} from "node:test";
import assert from "node:assert/strict";
import {evidence} from "../../supabase/functions/governance-watch/evidence.mjs";
const sources=[{"source_id":"GB-SCT-KB","jurisdiction":"GB-SCT","version":2,"url":"https://www.gov.scot/publications/home-education-guidance-2/pages/3/"},{"source_id":"GB-SCT-CONTACT-KB","jurisdiction":"GB-SCT","version":1,"url":"https://www.gov.scot/publications/home-education-guidance-2/pages/4/"}];
const pdf="%PDF-1.5\n"+" ".repeat(1200)+"%%EOF\n";
function reply(body=pdf,type="application/pdf",status=200){
 return new Response(body,{status,headers:{"Content-Type":type}});
}
test("only pinned primary identities can generate diagnostics",async()=>{
 for(const field of Object.keys(sources[0])){
  assert.deepEqual(await evidence([{...sources[0],[field]:null}]),[]);
 }
});
test("shared document yields two separate candidates and no primary results",async()=>{
 let calls=0;
 const rows=await evidence(sources,async(url,opts)=>{
  assert.equal(opts.redirect,"error");assert.ok(url.startsWith("https://www.gov.scot/"));calls++;return reply();
 });
 assert.equal(calls,1);assert.equal(rows.length,2);
 for(const row of rows){assert.match(row.sha256,/^[0-9a-f]{64}$/);assert.ok(!("digest" in row || "body" in row))}
});
test("candidate errors and false positives never generate fingerprints",async()=>{
 for(const fn of [()=>reply(pdf,"text/html"),()=>reply("blocked"),()=>reply(pdf+"extra"),
  ()=>reply(" ".repeat(5000001)),()=>reply(pdf,"application/pdf",403),()=>{throw Error("private")}]){
  const rows=await evidence(sources,fn);
  for(const row of rows){assert.ok(!row.sha256);assert.ok(!JSON.stringify(row).includes("private"))}
 }
});
