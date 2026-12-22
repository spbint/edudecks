import {test} from "node:test";
import assert from "node:assert/strict";
import {evidence} from "../../supabase/functions/governance-watch/evidence.mjs";
const source={"source_id":"US-DE-KB","jurisdiction":"US-DE","url":"https://education.delaware.gov/families/k12/homeschools-and-private-schools/annual-reporting/","version":2};
const check=(s,content)=>evidence([s],async(url,opts)=>{
 assert.equal(url,"https://delcode.delaware.gov/title14/c027/sc01/");
 assert.equal(opts.redirect,"error");
 return new Response("<main>"+content+" education ".repeat(40)+"</main>",{headers:{"Content-Type":"text/html"}});
});
test("Delaware legal evidence requires both dates and never records a primary result",async()=>{
 const sample="2704 July 31 September 30 statement of pupil enrollment";
 const [row]=await check(source,sample);
 assert.equal(row.comparison,"Markers only");
 assert.ok(!row.digest&&!row.body);
 for(const part of ["July 31","September 30","2704","statement of pupil enrollment"]){
  const [missing]=await check(source,sample.replace(part,"October 5"));
  assert.equal(missing.comparison,"Unavailable");
 }
 assert.deepEqual(await check({...source,version:source.version+1},sample),[]);
});
test("a failed official alternative cannot clear a primary failure",async()=>{
 const [row]=await evidence([source],async()=>new Response(null,{status:403}));
 assert.equal(row.status,"HTTP 403");
 assert.ok(!row.textSha256&&!row.sha256&&!row.digest);
});