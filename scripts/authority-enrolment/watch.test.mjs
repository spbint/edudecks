import {inspect,visible,compare} from "../../supabase/functions/governance-watch/monitor.mjs";
import test from "node:test";
import assert from "node:assert/strict";
const source={url:"https://www.gov.uk/home-education",source_id:"GB-ENG-6",version:1,jurisdiction:"GB-ENG"};
const page=(days,time=1)=>async()=>new Response("<main><script>"+time+"</script>Education reports must be made within "+days+" days. "+"Content ".repeat(40)+"</main>",{headers:{"content-type":"text/html"}});
test("Monitor ignores script noise and detects deadline edits",async()=>{
 const first=await inspect(source,page(30)),next={...source,prior:first.digest,sample:first.body};
 assert.ok(first.digest);assert.equal(first.digest,(await inspect(next,page(30,2))).digest);
 const edit=await inspect(next,page(14));assert.ok(edit.urgent);assert.match(edit.before_text,/30 days/);assert.match(edit.after_text,/14 days/);
 assert.equal(visible("<nav>Menu</nav> Education&nbsp; law"),"Education law");
 assert.equal(compare("alpha","beta").urgent,false);
});
test("Reject redirects beyond registered hosts and blocked responses",async()=>{
 let calls=0;const r=await inspect(source,async()=>{calls++;return Response.redirect("https://example.org/")});
 assert.equal(calls,1);assert.equal(r.digest,undefined);
 assert.equal((await inspect(source,async()=>new Response(null,{status:503}))).detail,"HTTP 503");
 assert.equal((await inspect(source,async()=>new Response("Access denied Education".repeat(90),{headers:{"content-type":"text/html"}}))).digest,undefined);
});
test("PDF replacement requires review and malformed documents fail",async()=>{
 const pdf=title=>async()=>new Response("%PDF-1.7 "+title+" %%EOF");
 const a=await inspect(source,pdf("form")),b=await inspect({...source,prior:a.digest,sample:a.body},pdf("new form"));
 assert.ok(b.urgent);assert.notEqual(a.digest,b.digest);assert.equal(b.before_text,a.body);
 assert.equal((await inspect(source,async()=>new Response("%PDF-1.7"))).digest,undefined);
});
test("Retry a transient connection only within the same time budget",async()=>{
 let calls=0,signal;
 const r=await inspect(source,async(url,options)=>{
  if(!calls++){signal=options.signal;throw new TypeError("connection closed")}
  assert.equal(options.signal,signal);
  return page(30)();
 });
 assert.ok(r.digest);assert.equal(calls,2);
});
test("Access refusals are final and connection details remain private",async()=>{
 let calls=0;
 const blocked=await inspect(source,async()=>{calls++;return new Response(null,{status:403})});
 assert.equal(calls,1);assert.equal(blocked.detail,"HTTP 403");
 const failure=await inspect(source,async()=>{throw Error("TLS certificate failure private endpoint")});
 assert.equal(failure.detail,"TLS connection failed");assert.equal(failure.digest,undefined);
});
test("A publisher homepage or soft 404 cannot replace a publication",async()=>{
 const moved=await inspect(source,async()=>Response.redirect("https://www.gov.uk/"));
 const missing=await inspect(source,async()=>new Response("<title>404 | Department</title>"+"Education ".repeat(55),{headers:{"content-type":"text/html"}}));
 for(const row of [moved,missing]){
  assert.equal(row.detail,"Publication moved or missing");assert.equal(row.digest,undefined);
 }
});
test("Do not retry TLS failures or expose the destination",async()=>{
 let attempts=0;
 const row=await inspect(source,async()=>{attempts++;throw new TypeError("TLS certificate invalid at private endpoint")});
 assert.equal(attempts,1);assert.equal(row.detail,"TLS connection failed");
});
