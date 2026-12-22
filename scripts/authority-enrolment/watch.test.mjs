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

test("Virginia navigation changes remain observable and substantive edits stay urgent",()=>{
 const s="22.1-254.1. requirements for home instruction. A parent shall file by August 15.";
 const old=s+" Virginia Law Library The Code of Virginia, Constitution of Virginia, Charters, Authorities, Compacts and Uncodified Acts are available in both PDF and CSV formats. Helpful Resources Virginia Code Commission Virginia Register of Regulations U.S. Constitution For Developers The Virginia Law website data is available via a web service.";
 assert.equal(compare(old,s,"US-VA-KB").urgent,false);
 assert.match(compare(old,s,"US-VA-KB").detail,/Registrar review/);
 assert.equal(compare(old,s.replace("15","16"),"US-VA-KB").urgent,true);
 assert.doesNotMatch(compare(old,s,"US-VA-OTHER").detail,/footer/);
});
test("Arizona script shells use only the mapped official section and fail closed",async()=>{
 for(const [id,num] of [["US-AZ-KB","00802"],["US-AZ-ROUTE-KB","00828"]]){
 const az={jurisdiction:"US-AZ",source_id:id,version:1,url:"https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F"+num+".htm"};
 const html=s=>new Response(s,{headers:{"content-type":"text/html"}});
 let calls=0;
 const result=await inspect(az,async u=>{
  calls++;if(u.search)return html("<script>viewer()</script>");
  assert.equal(u.href,"https://www.azleg.gov/ars/15/"+num+".htm");
  return html("15-"+Number(num)+". "+"School instruction ".repeat(22));
 });
 assert.ok(result.digest);assert.equal(calls,2);
 const wrong=await inspect(az,async u=>html(u.search?"<iframe></iframe>":"15-999. "+"Education ".repeat(44)));
 assert.equal(wrong.digest,undefined);
 calls=0;
 const blocked=await inspect(az,async()=>{calls++;return html("<script>captcha</script>Access denied")});
 assert.equal(calls,1);assert.equal(blocked.digest,undefined);
 }
});

test("South Australia print date does not hide simultaneous legal text edits",()=>{
 const a="Education shall begin this term. home-education Last Updated: 10/03/26 Printed on: 21/12/26 Copyright statement: SA.GOV.AU";
 const b=a.replace("21/12/26","22/12/26");
 assert.match(compare(a,b,"AU-SA-PLAN-KB").detail,/print date only/);
 assert.equal(compare(a,b.replace("shall","must"),"AU-SA-PLAN-KB").urgent,true);
});

test("NYC menu requires an exact terminal delta in either direction",()=>{
 const a="Reports must be sent within 30 days. homeschool@schools.nyc.gov Other Ways to Graduate Free Student Meals See what's on the menu Transportation See Transportation Overview";
 const b=a.replace("Free Student","Enrollment Forms Family Welcome Centers Home Schooling Meeting Student Needs New Students Transfers Free Student");
 for(const [x,y] of [[a,b],[b,a]]){
  assert.match(compare(x,y,"US-NY-10").detail,/navigation only/);
  assert.doesNotMatch(compare(x,y,"US-NY-9").detail,/navigation only/);
  assert.doesNotMatch(compare(x+" more",y+" more","US-NY-10").detail,/navigation only/);
  assert.equal(compare(x,y.replace("30","20"),"US-NY-10").urgent,true);
 }
});
test("Blocked redirects disclose no destination details and cannot supply a baseline",async()=>{
 for(const [target,reason] of [["http://www.gov.uk/x","Insecure redirect blocked"],["https://example.com/","Unlisted redirect host blocked"]]){
  let n=0;
  const r=await inspect(source,async()=>{n++;return Response.redirect(target,302)});
  assert.equal(n,1);assert.equal(r.detail,reason);assert.equal(r.digest,undefined);
 }
});
test("Extended PDF allowance stays on the exact Alabama attendance manual",async()=>{
 const al={source_id:"US-AL-KB",jurisdiction:"US-AL",version:2,url:"https://www.alabamaachieves.org/wp-content/uploads/2022/02/PS_202224_AmendedAlabamaAttendanceManual2422_V1.0.pdf"};
 const pdf=(size,contentType="application/pdf")=>{
  const bytes=new Uint8Array(size);
  bytes.set(new TextEncoder().encode("%PDF-1.7"));
  bytes.set(new TextEncoder().encode("%%EOF"),size-5);
  return new Response(bytes,{headers:{"content-type":contentType}});
 };
 assert.ok((await inspect(al,async()=>pdf(5674278))).digest);
 assert.equal((await inspect(al,async()=>pdf(6000001))).detail,"Document over 6 MB");
 assert.equal((await inspect({...al,url:al.url+"?other"},async()=>pdf(5674278))).detail,"Document over 5 MB");
 assert.equal((await inspect(al,async()=>pdf(5674278,"text/html"))).detail,"Document over 5 MB");
 let i=0;
 assert.equal((await inspect(al,async()=>i++?pdf(5674278):Response.redirect(al.url))).detail,"Document over 5 MB");
});
test("SD chapter accepts UTF-16 only with the right subject and section",async()=>{
 const sd={source_id:"US-SD-KB",jurisdiction:"US-SD",version:2,url:"https://sdlegislature.gov/api/Statutes/13-27.html?all=true"};
 const reader=t=>async()=>new Response(Buffer.from("\ufeff<main>Chapter 13-27 "+t+" "+'School attendance '.repeat(25)+"</main>",'utf16le'),{headers:{"content-type":"text/html"}});
 const r=await inspect(sd,reader("13-27-3. Alternative instruction"));
 assert.ok(r.digest);assert.match(r.body,/Alternative instruction/);
 assert.equal((await inspect(sd,reader("13-27-30. Alternative instruction"))).digest,undefined);
 assert.equal((await inspect(sd,reader("13-27-3. Other material"))).digest,undefined);
});
test("Arizona viewer can hold text outside main, but navigation is insufficient",async()=>{
 const az={source_id:"US-AZ-KB",jurisdiction:"US-AZ",version:2,url:"https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00802.htm"};
 const read=t=>async()=>new Response("<main></main><article>15-802. "+t+" "+'School instruction '.repeat(22)+"</article>",{headers:{"content-type":"text/html"}});
 assert.ok((await inspect(az,read("Homeschool affidavit"))).digest);
 assert.equal((await inspect(az,read("Affidavit"))).digest,undefined);
 assert.equal((await inspect(az,read("Access denied Homeschool affidavit"))).digest,undefined);
});
test("Delaware packet limit is restricted to the direct PDF",async()=>{
 const source={source_id:'US-DE-FILING-KB',version:1,jurisdiction:'US-DE',url:"https://education.delaware.gov/wp-content/uploads/2023/07/NEW-NPS-Info-Packet-updated-07102023.pdf"};
 const pdf=n=>{const b=Buffer.alloc(n);b.write('%PDF-');b.write('%%EOF',n-5);return new Response(b,{headers:{'content-type':'application/pdf'}})};
 assert.ok((await inspect(source,async()=>pdf(7967561))).digest);
 assert.equal((await inspect(source,async()=>pdf(8000001))).detail,"Document over 8 MB");
 assert.equal((await inspect({...source,url:source.url+"?v=2"},async()=>pdf(7967561))).detail,"Document over 5 MB");
});
test("Georgia accepts only the exact official embedded article",async()=>{
 const s={source_id:"US-GA-KB",version:2,jurisdiction:"US-GA",url:"https://gadoe.org/parent-family-resources/home-school/"};
 const content="20-2-690 Declaration of Intent to home school. "+"Education ".repeat(65);
 const serve=(uri="/parent-family-resources/home-school/",article=content,prefix="")=>async()=>new Response(prefix+'<script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{pageProps:{__SEED_NODE__:{uri},__TEMPLATE_QUERY_DATA__:{page:{content:article}}}}})+'</script>',{headers:{"content-type":"text/html"}});
 assert.equal((await inspect(s,serve())).body,content.trim());
 for(const get of [serve("/other"),serve(undefined,"School ".repeat(100)),serve(undefined,content,"Access denied")])assert.equal((await inspect(s,get)).digest,undefined);
 assert.equal((await inspect({...s,version:3},serve())).digest,undefined);
});

test("Virginia heading dates require review and cannot hide a rule change",()=>{
 const page=(date,days=15)=>"Chapter 14. Pupils "+date+" § 22.1-254.1 . Declaration of policy; requirements for home instruction of children. Must report within "+days+" days.";
 const a=page("12/21/2026"),b=page("12/22/2026");
 const result=compare(a,b,"US-VA-KB");
 assert.match(result.detail,/heading date only.*Registrar review/);
 assert.equal(result.urgent,false);
 assert.notEqual(result.before_text,result.after_text);
 assert.equal(compare(a,page("12/22/2026",16),"US-VA-KB").urgent,true);
 for(const [before,after,id] of [[a,b,"US-NY-9"],[a,page("2/30/2026"),"US-VA-KB"],[a+"x".repeat(145000),b+"x".repeat(145000),"US-VA-KB"]])
  assert.doesNotMatch(compare(before,after,id).detail,/heading date only/);
});
