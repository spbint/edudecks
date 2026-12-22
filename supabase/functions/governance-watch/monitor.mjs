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
// Match only the exact navigation delta observed on Virginia's section page.
// Keep the original hashes and the independent review requirement on every change.
const virginiaFooter=" Virginia Law Library The Code of Virginia, Constitution of Virginia, Charters, Authorities, Compacts and Uncodified Acts are available in both PDF and CSV formats. Helpful Resources Virginia Code Commission Virginia Register of Regulations U.S. Constitution For Developers The Virginia Law website data is available via a web service.";
export function compare(old,body,sourceId=""){
 // Only the date in the chapter heading. Preserve the change and both fingerprints.
 if(sourceId==="US-VA-KB" && old!==body && old.length<145000 && body.length<145000){
  const heading=/Chapter 14\. Pupils (\d{1,2})\/(\d{1,2})\/(20\d{2}) § 22\.1-254\.1 \. Declaration of policy; requirements for home instruction of children\./;
  const a=old.match(heading),b=body.match(heading);
  const valid=m=>{
   const d=new Date(Date.UTC(+m[3],+m[1]-1,+m[2]));
   return d.getUTCFullYear()===+m[3]&&d.getUTCMonth()===+m[1]-1&&d.getUTCDate()===+m[2];
  };
  if(a&&b&&valid(a)&&valid(b)&&a.index===b.index&&old.replace(heading,b[0])===body)
   return {urgent:false,before_text:a[0],after_text:b[0],detail:"Virginia chapter heading date only. Registrar review required"};
 }
 if(sourceId==="US-WV-KB" && old!==body && [old,body].every(t=>t.includes("18-8-1")&&/home instruction/i.test(t))){
  const timing=/Loading Articles 0\.[0-9]{5,20} Bill History/;
  const a=old.match(timing), b=body.match(timing);
  if(a&&b&&old.replace(timing,"")===body.replace(timing,"")&&a.index===b.index)
   return {urgent:false,before_text:a[0],after_text:b[0],detail:"West Virginia load time only. Registrar review required"};
 }
 if(sourceId==="US-VA-KB" && [old,body].every(x=>x.includes("22.1-254.1.")&&x.includes("home instruction")) &&
    (old===body+virginiaFooter||body===old+virginiaFooter)){
  return {urgent:false,before_text:old.slice(-430),after_text:body.slice(-430),detail:"Virginia library footer only. Registrar review required"};
 }
 if(sourceId==="AU-SA-PLAN-KB" && old!==body && old.includes("home-education Last Updated:")){
  const printDate=/Printed on: \d{2}\/\d{2}\/\d{2} Copyright statement: SA\.GOV\.AU/;
  if(old.replace(printDate,"")===body.replace(printDate,"")&&printDate.test(old)&&printDate.test(body))
   return {urgent:false,before_text:old.slice(-250),after_text:body.slice(-250),detail:"SA print date only. Registrar review required"};
 }
 // Only a reversible, trailing NYC menu edit. Never normalise the stored body.
 if(sourceId==="US-NY-10" && old!==body){
  const left="Other Ways to Graduate ",right="Free Student Meals See what's on the menu Transportation See Transportation Overview";
  const menu="Enrollment Forms Family Welcome Centers Home Schooling Meeting Student Needs New Students Transfers ";
  const longer=old.length>body.length?old:body, shorter=longer===old?body:old;
  const pos=longer.lastIndexOf(left+menu+right);
  if(pos>0 && longer.endsWith(left+menu+right) && longer.slice(0,pos)+left+right===shorter &&
    shorter.slice(0,pos).includes("homeschool@schools.nyc.gov"))
   return {urgent:false,before_text:old.slice(-310),after_text:body.slice(-310),detail:"NYC navigation only. Registrar review required"};
 }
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
  if(hop && u.protocol!=="https:")throw Error("Insecure redirect blocked");
  if(hop && !hosts.has(u.hostname))throw Error("Unlisted redirect host blocked");
  if(u.protocol!=="https:"||!hosts.has(u.hostname)||u.port||u.username||u.password)throw Error("Unapproved address");
  if(hop && u.pathname==="/" && new URL(original).pathname!=="/" && !u.search)throw Error("Publication moved or missing");
  const r=await request(u,{signal,redirect:"manual",headers:{"User-Agent":"MyLearna-Governance/1.0 (public education source monitoring)"}});
  if(r.status>=300&&r.status<400&&r.headers.has("location")){
   await r.body?.cancel();url=new URL(r.headers.get("location"),u).href;continue;
  }
  if(r.status!==200||!r.body){await r.body?.cancel();throw Error("HTTP "+r.status)}
  // The 22 December attendance manual was 5,674,278 bytes. This allowance
  // never transfers to a redirect, another file or a non-PDF response.
  const manual="https://www.alabamaachieves.org/wp-content/uploads/2022/02/PS_202224_AmendedAlabamaAttendanceManual2422_V1.0.pdf";
  const packet="https://education.delaware.gov/wp-content/uploads/2023/07/NEW-NPS-Info-Packet-updated-07102023.pdf";
  const initialPdf=hop===0&&/^application\/pdf(?:;|$)/i.test(r.headers.get("content-type")??"");
  const limit=initialPdf&&url===manual?6000000:initialPdf&&url===packet?8000000:5000000;
  const chunks=[];let size=0;
  for await(const part of r.body){
   size+=part.length;if(size>limit)throw Error("Document over "+limit/1000000+" MB");chunks.push(part);
  }
  const bytes=new Uint8Array(size);let at=0;
  for(const part of chunks){bytes.set(part,at);at+=part.length}
  return {bytes,type:r.headers.get("content-type")??""};
 }
 throw Error("Redirect limit");
}
// Georgia delivers the official article in a JSON script. Read the registered
// page only. Never evaluate scripts or use cached neighbouring pages.
function georgiaArticle(raw){
 const blocks=[...raw.matchAll(/<script\s+id="__NEXT_DATA__"\s+type="application\/json"\s*>([\s\S]*?)<\/script>/gi)];
 if(blocks.length!==1)return "";
 try{
  const data=JSON.parse(blocks[0][1])?.props?.pageProps;
  const page=data?.__TEMPLATE_QUERY_DATA__?.page;
  if(data?.__SEED_NODE__?.uri!=="/parent-family-resources/home-school/"||typeof page?.content!=="string")return "";
  const text=visible(page.content);
  return /20-2-690/.test(text)&&/declaration of intent/i.test(text)&&/home school/i.test(text)&&text.length>500?text:"";
 }catch{return ""}
}
export async function inspect(s,request=fetch){
 const row={source_id:s.source_id,jurisdiction:s.jurisdiction,version:s.version};
 try{
  // Keep both attempts inside the original budget. Never retry a policy rejection.
  const wv=s.source_id==="US-WV-KB"&&s.jurisdiction==="US-WV"&&s.version===2&&s.url==="https://code.wvlegislature.gov/18-8-1/";
  // Only the slow West Virginia statute gets additional time inside the 65s dispatch.
  const deadline=AbortSignal.timeout(wv?41000:26000);
  // This viewer encodes the official document path itself. Pin the equivalent
  // HTTPS document and validate the printed section number before hashing it.
  const canonical=s.source_id==="US-AZ-KB" && s.jurisdiction==="US-AZ" &&
   s.url==="https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00802.htm";
  const target=s.url;
  let response;
  try{
   response=await download(target,request,deadline);
  }catch(error){
   if(deadline.aborted||/certificate|tls/i.test(error.message)||!(error instanceof TypeError||/^HTTP (502|504)$/.test(error.message)))throw error;
   await new Promise(done=>setTimeout(done,250));
   response=await download(target,request,deadline);
  }
  // The Arizona viewer can return an empty script shell. Only try its own
  // exact published section, never a URL provided by a page or redirect.
  const az={"US-AZ-KB":"00802","US-AZ-ROUTE-KB":"00828"}[s.source_id];
  let direct=false;
  if(az && s.jurisdiction==="US-AZ" && s.url==="https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F"+az+".htm"
    && response.type.toLowerCase().includes("html")){
   const shell=new TextDecoder().decode(response.bytes);
   if(visible(shell).length<250 && !(canonical && /15-802/.test(shell) && /affidavit/i.test(shell)) && /<(?:iframe|script)\b/i.test(shell)
     && !/captcha|access denied|just a moment|verify you are human|request rejected|not found|challenge/i.test(shell)){
    response=await download("https://www.azleg.gov/ars/15/"+az+".htm",request,deadline);
    direct=true;
   }
  }
  const {bytes,type}=response;
  const pdf=new TextDecoder().decode(bytes.slice(0,5))==="%PDF-";
  if((canonical||direct)&&pdf)throw Error("Unexpected document type");
  if(wv&&pdf)throw Error("Unexpected document type");
  if(pdf){
   if(!new TextDecoder().decode(bytes.slice(-2048)).includes("%%EOF"))throw Error("Incomplete PDF");
   const hash=await digest(bytes);
   return {...row,digest:hash,body:"PDF "+hash,urgent:true,detail:"PDF fingerprint",
    ...(s.prior&&s.prior!==hash?{before_text:s.sample,after_text:"PDF "+hash}:{})};
  }
  if(/pdf(?:-1)?(?:#|$)/i.test(s.url)||!type.toLowerCase().includes("html"))throw Error("Unexpected document type");
  // The official chapter is UTF-16. Decode its bytes before stripping markup.
  const sd=s.source_id==="US-SD-KB"&&s.jurisdiction==="US-SD"&&s.url==="https://sdlegislature.gov/api/Statutes/13-27.html?all=true";
  const little=bytes[0]===255&&bytes[1]===254||bytes[0]===60&&bytes[1]===0;
  const big=bytes[0]===254&&bytes[1]===255||bytes[0]===0&&bytes[1]===60;
  const raw=new TextDecoder(sd&&little?"utf-16le":sd&&big?"utf-16be":"utf-8").decode(bytes);
  let text=visible(raw);
  if(s.source_id==="US-GA-KB"&&s.version===2&&s.jurisdiction==="US-GA"&&s.url==="https://gadoe.org/parent-family-resources/home-school/"&&text.length<250&&
    !/captcha|access denied|verify you are human|request rejected|just a moment/i.test(text)){
    text=georgiaArticle(raw)||text;
  }
  // Some state viewers put the statute outside an empty main element.
  if(canonical&&!direct&&text.length<250)text=visible(raw.replace(/<(\/?)main\b/gi,"<$1div"));
  if(canonical&&!direct&&(!/15-802\b/.test(text)||!/affidavit/i.test(text)||!/homeschool/i.test(text)))
   throw Error("Content needs manual verification");
  if(wv&&(!/18-8-1\b/.test(text)||!/home instruction/i.test(text)))throw Error("Content needs manual verification");
  if(sd&&(!/13-27-3\b/.test(text)||!/alternative instruction/i.test(text)))throw Error("Content needs manual verification");
  if(/<(?:title|h1)\b[^>]*>[^<]{0,100}(?:\b404\b|page (?:not found|has moved)|document (?:not found|removed)|resource gone)/i.test(raw)
    ||/page not found|this publication has moved/i.test(text.slice(0,250)))throw Error("Publication moved or missing");
  if(text.length<250 && /<(?:iframe|script)\b/i.test(raw) && !/captcha|access denied|just a moment|verify you are human|request rejected|challenge/i.test(raw))
   throw Error("Script shell needs manual verification");
  if(text.length<250||/captcha|access denied|just a moment|page not found|verify you are human|request rejected|enable javascript to continue/i.test(text.slice(0,600))
    ||!/educat|school|instruct|learning|legislation/i.test(text))throw Error("Content needs manual verification");
  if(direct&&!text.includes("15-"+Number(az)+"."))throw Error("Content needs manual verification");
  const hash=await digest(encoder.encode(text)),body=Array.from(text).slice(0,145000).join("");
  let change={detail:direct?"Arizona direct section 15-"+Number(az):"Page text"};
  if(s.prior&&hash!==s.prior){
   change=body===s.sample?{urgent:true,detail:"Change beyond excerpt limit. Review full document."}:compare(s.sample,body,s.source_id);
  }
  return {...row,digest:hash,body,...change};
 }catch(e){
  const reason=/^(HTTP \d+|Publication moved or missing|Unapproved address|Insecure redirect blocked|Unlisted redirect host blocked|Redirect limit|Document over [568] MB|Incomplete PDF|Unexpected document type|Script shell needs manual verification|Content needs manual verification)$/.test(e.message)?e.message:"Network or timeout";
  const detail=reason!=="Network or timeout"?reason:
   e.name==="TimeoutError"||e.name==="AbortError"?"Request timed out":
   /certificate|tls/i.test(e.message)?"TLS connection failed":
   /dns|resolve/i.test(e.message)?"DNS lookup failed":"Network or timeout";
  return {...row,detail};
 }
}


