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

test("unrelated valid PDFs cannot match pinned publisher bytes",async()=>{
 const rows=await evidence(sources,async()=>reply());
 assert.ok(rows.length===2 && rows.every(x=>x.comparison==="Edition differs"));
 const blocked=await evidence(sources,async()=>reply("blocked","text/html",403));
 assert.ok(blocked.every(x=>x.comparison==="Unavailable"&&!x.sha256));
});
test("statute edition is tied to the statute and never covers DPI guidance",async()=>{
 const source={source_id:"US-WI-STATUTE-KB",jurisdiction:"US-WI",version:1,url:"https://docs.legis.wisconsin.gov/statutes/statutes/118/165"};
 const rows=await evidence([source],async()=>reply());
 assert.equal(rows.length,1);
 assert.equal(rows[0].pdf,"https://docs.legis.wisconsin.gov/statutes/statutes/118.pdf");
 assert.equal(rows[0].comparison,"Edition differs");
 assert.deepEqual(await evidence([{...source,source_id:"US-WI-KB"}]),[]);
});

test("DPI FAQ evidence is scoped to the FAQ and cannot clear a sample form",async()=>{
 const s={source_id:"US-WI-KB",jurisdiction:"US-WI",version:2,url:"https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf"};
 const html="Frequently Asked Questions PI-1206 875 hours "+"home education ".repeat(40);
 const probe=body=>evidence([s],async(url,opts)=>{
  if(url.endsWith('/download?inline'))return reply('blocked','text/html',403);
  assert.equal(url,"https://dpi.wi.gov/parental-education-options/home-based");
  assert.equal(opts.redirect,"error");return reply(body,"text/html");
 });
 const [r,doc]=await probe(html);
 assert.ok(!doc.sha256);
 assert.equal(r.comparison,"Markers only");
 assert.match(r.textSha256,/^[a-f0-9]{64}$/);
 assert.ok(!r.digest&&!r.sha256&&!r.body);
 for(const body of ["Access denied "+html,"<script>"+html+"</script>",html.replace("875","800")])
  assert.equal((await probe(body))[0].textSha256,undefined);
 assert.deepEqual(await evidence([{...s,source_id:"US-WI-FILING-KB"}]),[]);
});

test("unrecognised Word archive never matches DPI evidence",async()=>{
 const rows=await evidence([{source_id:"US-WI-KB",jurisdiction:"US-WI",version:2,url:"https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf"}],
  async()=>reply("PK\x03\x04"+"x".repeat(1600),"application/octet-stream"));
 assert.equal(rows.find(x=>x.docx).comparison,"Edition differs");
});
