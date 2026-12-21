const hosts=new Set(["www.legislation.tas.gov.au","www2.vrqa.vic.gov.au","content.legislation.vic.gov.au","www.qld.gov.au","education.qld.gov.au","www.legislation.qld.gov.au",
 "www.gov.uk","www.legislation.gov.uk","consult.education.gov.uk","www.nysed.gov","www.schools.nyc.gov","tea2.tea.texas.gov","tea.texas.gov"]);
// Official hosts for the 4.8L research editions. Redirects use the same allowlist.
for(const host of [
 "www.nsw.gov.au",
 "www.education.sa.gov.au",
 "www.education.wa.edu.au",
 "www.act.gov.au",
 "service.nt.gov.au","nt.gov.au","www.sa.gov.au",
 "www.gov.wales",
 "www.gov.scot","oer.tas.gov.au",
 "www.ksde.gov","www.cga.ct.gov","mca.legmt.gov","sdlegislature.gov","legislature.vermont.gov",
 "www.akleg.gov","www.sde.idaho.gov","www.nj.gov","edu.wyoming.gov",
 "hawaiipublicschools.org","apps.legislature.ky.gov","regs.maryland.gov",
 "ndlegis.gov","codes.ohio.gov","docs.legis.wisconsin.gov","dpi.wi.gov","legis.la.gov",
 "www.flsenate.gov","www.scstatehouse.gov","law.lis.virginia.gov",
 "www.revisor.mn.gov","legislature.maine.gov","gc.nh.gov",
 "www.doe.mass.edu",
 "www.legis.state.pa.us",
 "webserver.rilegislature.gov",
 "www.education-ni.gov.uk",
 "www.eani.org.uk",
 "www.alabamaachieves.org",
 "education.alaska.gov",
 "www.azleg.gov",
 "dese.ade.arkansas.gov",
 "www.cde.ca.gov",
 "www.cde.state.co.us",
 "portal.ct.gov",
 "education.delaware.gov",
 "www.fldoe.org",
 "gadoe.org",
 "www.hawaiipublicschools.org",
 "legislature.idaho.gov",
 "www.isbe.net",
 "www.in.gov",
 "educate.iowa.gov",
 "ksde.gov",
 "www.education.ky.gov",
 "doe.louisiana.gov",
 "www.maine.gov",
 "marylandpublicschools.org",
 "www.mass.gov",
 "www.michigan.gov",
 "education.mn.gov",
 "mdek12.org",
 "revisor.mo.gov",
 "flathead.mt.gov",
 "www.education.ne.gov",
 "www.leg.state.nv.us",
 "www.education.nh.gov",
 "nj.gov",
 "web.ped.nm.gov",
 "www.doa.nc.gov",
 "www.nd.gov",
 "education.ohio.gov",
 "oklahoma.gov",
 "www.oregon.gov",
 "www.pa.gov",
 "ride.ri.gov",
 "www.ed.sc.gov",
 "doe.sd.gov",
 "www.tn.gov",
 "schools.utah.gov",
 "education.vermont.gov",
 "www.doe.virginia.gov",
 "app.leg.wa.gov",
 "code.wvlegislature.gov",
 "sms.dpi.wi.gov",
 "wyoleg.gov",
 "osse.dc.gov"
])hosts.add(host);
const encoder=new TextEncoder();
async function digest(bytes){
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
}
export function visible(raw){
 const main=raw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]??raw;
 return main.replace(/<!--[\s\S]*?-->/g," ").replace(/<(script|style|nav|footer|noscript|svg|header)\b[^>]*>[\s\S]*?<\/\1>/gi," ")
  .replace(/<[^>]*>/g," ").replace(/&(?:nbsp|#160);/gi," ").replace(/&amp;/gi,"&")
  .replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim();
}
export function compare(old,body){
 let start=0,end=0;
 while(start<Math.min(old.length,body.length)&&old[start]===body[start])start++;
 while(end<Math.min(old.length,body.length)-start&&old[old.length-1-end]===body[body.length-1-end])end++;
 const passage=x=>x.slice(Math.max(0,start-100),Math.min(x.length-end+100,start+350));
 const keywords=/\b(must|shall|required|requirement[s]?|days?|weeks?|deadline|commenc\w*|effective|exempt\w*|penalt\w*|regist\w*|report\w*|repeal\w*|amend\w*)\b/i;
 const urgent=[old,body].some(x=>keywords.test(x.slice(Math.max(0,start-35),x.length-end+35)));
 return {urgent,before_text:passage(old),after_text:passage(body),detail:urgent?"Requirement or timing language nearby":"Page text changed"};
}
async function download(original,request,signal){
 let url=original;

 for(let hop=0;hop<4;hop++){
  const u=new URL(url);
  if(u.protocol!=="https:"||!hosts.has(u.hostname)||u.port||u.username||u.password)throw Error("Unapproved address");
  if(hop && u.pathname==="/" && new URL(original).pathname!=="/" && !u.search)throw Error("Publication moved or missing");
  const r=await request(u,{signal,redirect:"manual",headers:{"User-Agent":"MyLearna-Governance/1.0 (public education source monitoring)"}});
  if(r.status>=300&&r.status<400&&r.headers.has("location")){
   await r.body?.cancel();url=new URL(r.headers.get("location"),u).href;continue;
  }
  if(r.status!==200||!r.body){await r.body?.cancel();throw Error("HTTP "+r.status)}
  const chunks=[];let size=0;
  for await(const part of r.body){
   size+=part.length;if(size>5000000)throw Error("Document over 5 MB");chunks.push(part);
  }
  const bytes=new Uint8Array(size);let at=0;
  for(const part of chunks){bytes.set(part,at);at+=part.length}
  return {bytes,type:r.headers.get("content-type")??""};
 }
 throw Error("Redirect limit");
}
export async function inspect(s,request=fetch){
 const row={source_id:s.source_id,jurisdiction:s.jurisdiction,version:s.version};
 try{
  // Keep both attempts inside the original budget. Never retry a policy rejection.
  const deadline=AbortSignal.timeout(18000);
  let response;
  try{
   response=await download(s.url,request,deadline);
  }catch(error){
   if(deadline.aborted||/certificate|tls/i.test(error.message)||!(error instanceof TypeError||/^HTTP (502|504)$/.test(error.message)))throw error;
   await new Promise(done=>setTimeout(done,250));
   response=await download(s.url,request,deadline);
  }
  const {bytes,type}=response;
  const pdf=new TextDecoder().decode(bytes.slice(0,5))==="%PDF-";
  if(pdf){
   if(!new TextDecoder().decode(bytes.slice(-2048)).includes("%%EOF"))throw Error("Incomplete PDF");
   const hash=await digest(bytes);
   return {...row,digest:hash,body:"PDF "+hash,urgent:true,detail:"PDF fingerprint",
    ...(s.prior&&s.prior!==hash?{before_text:s.sample,after_text:"PDF "+hash}:{})};
  }
  if(/pdf(?:-1)?(?:#|$)/i.test(s.url)||!type.toLowerCase().includes("html"))throw Error("Unexpected document type");
  const raw=new TextDecoder().decode(bytes),text=visible(raw);
  if(/<(?:title|h1)\b[^>]*>[^<]{0,100}(?:\b404\b|page (?:not found|has moved)|document (?:not found|removed)|resource gone)/i.test(raw)
    ||/page not found|this publication has moved/i.test(text.slice(0,250)))throw Error("Publication moved or missing");
  if(text.length<250||/captcha|access denied|just a moment|page not found|verify you are human|request rejected|enable javascript to continue/i.test(text.slice(0,600))
    ||!/educat|school|instruct|learning|legislation/i.test(text))throw Error("Content needs manual verification");
  const hash=await digest(encoder.encode(text)),body=Array.from(text).slice(0,145000).join("");
  let change={detail:"Page text"};
  if(s.prior&&hash!==s.prior){
   change=body===s.sample?{urgent:true,detail:"Change beyond excerpt limit. Review full document."}:compare(s.sample,body);
  }
  return {...row,digest:hash,body,...change};
 }catch(e){
  const reason=/^(HTTP \d+|Publication moved or missing|Unapproved address|Redirect limit|Document over 5 MB|Incomplete PDF|Unexpected document type|Content needs manual verification)$/.test(e.message)?e.message:"Network or timeout";
  const detail=reason!=="Network or timeout"?reason:
   e.name==="TimeoutError"||e.name==="AbortError"?"Request timed out":
   /certificate|tls/i.test(e.message)?"TLS connection failed":
   /dns|resolve/i.test(e.message)?"DNS lookup failed":"Network or timeout";
  return {...row,detail};
 }
}
