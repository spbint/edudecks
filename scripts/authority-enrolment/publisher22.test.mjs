import {test} from "node:test";
import assert from "node:assert/strict";
import {inspectReference,evidence} from "../../supabase/functions/governance-watch/evidence.mjs";
import {inspect} from "../../supabase/functions/governance-watch/monitor.mjs";
const items=[{"source_id":"US-CT-PA26-37-P22","jurisdiction":"US-CT","version":1,"url":"https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF"},{"source_id":"US-WI-DPI-FAQ-P22","jurisdiction":"US-WI","version":1,"url":"https://dpi.wi.gov/media/27643/download?inline"}];
test("candidates require exact identity and edition",async()=>{
 for(const item of items){
  for(const key in item){
   let called=false;
   const row=await inspectReference({...item,[key]:null},async()=>{called=true});
   assert.equal(called,false);assert.equal(row.digest,undefined);
  }
  const word=item.url.includes("media/");
  const row=await inspectReference(item,async()=>new Response(word?"PK\x03\x04"+"a".repeat(1300):"%PDF-1.6"+"a".repeat(1300)+"%%EOF",
   {headers:{"Content-Type":word?"application/octet-stream":"application/pdf"}}));
  assert.match(row.detail,/Edition differs/);assert.equal(row.digest,undefined);
 }
});
test("separate copy never credited to failing original",async()=>{
 const original={"source_id":"US-CT-ROUTE-KB","version":1,"jurisdiction":"US-CT","url":"https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF"};
 assert.deepEqual(await evidence([original],fetch,true),[]);
 assert.equal((await inspectReference(original)).digest,undefined);
});
test("West Virginia needs both the section and the home instruction provision",async()=>{
 const s={source_id:"US-WV-KB",jurisdiction:"US-WV",version:2,url:"https://code.wvlegislature.gov/18-8-1/"};
 const check=t=>inspect(s,async()=>new Response("<main>"+t+" education ".repeat(40)+"</main>",{headers:{"Content-Type":"text/html"}}));
 assert.equal((await check("18-8-1")).digest,undefined);
 assert.equal((await check("home instruction")).digest,undefined);
 assert.ok((await check("18-8-1 home instruction")).digest);
});
import {compare} from "../../supabase/functions/governance-watch/monitor.mjs";
test("only the observed WV timer can be classified as page noise",()=>{
 const a="18-8-1 home instruction Loading Articles 0.24392199516296 Bill History 2025";
 const b=a.replace("0.24392199516296","0.0042121410369873");
 assert.match(compare(a,b,"US-WV-KB").detail,/load time only/);
 assert.doesNotMatch(compare(a,b+" amended","US-WV-KB").detail,/load time only/);
 assert.doesNotMatch(compare(a,b,"US-WV-ASSURANCE-KB").detail,/load time only/);
});
