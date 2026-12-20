const hosts=new Set(["www.legislation.tas.gov.au","www2.vrqa.vic.gov.au","www.qld.gov.au","education.qld.gov.au",
 "www.gov.uk","www.legislation.gov.uk","consult.education.gov.uk","www.nysed.gov","www.schools.nyc.gov","tea2.tea.texas.gov","tea.texas.gov"]);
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
async function download(url,request){
 const signal=AbortSignal.timeout(18000);
 for(let hop=0;hop<4;hop++){
  const u=new URL(url);
  if(u.protocol!=="https:"||!hosts.has(u.hostname)||u.port||u.username||u.password)throw Error("Unapproved address");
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
  const {bytes,type}=await download(s.url,request);
  const pdf=new TextDecoder().decode(bytes.slice(0,5))==="%PDF-";
  if(pdf){
   if(!new TextDecoder().decode(bytes.slice(-2048)).includes("%%EOF"))throw Error("Incomplete PDF");
   const hash=await digest(bytes);
   return {...row,digest:hash,body:"PDF "+hash,urgent:true,detail:"PDF fingerprint",
    ...(s.prior&&s.prior!==hash?{before_text:s.sample,after_text:"PDF "+hash}:{})};
  }
  if(/pdf(?:-1)?(?:#|$)/i.test(s.url)||!type.toLowerCase().includes("html"))throw Error("Unexpected document type");
  const raw=new TextDecoder().decode(bytes),text=visible(raw);
  if(text.length<250||/captcha|access denied|just a moment|page not found|verify you are human|request rejected|enable javascript to continue/i.test(text.slice(0,600))
    ||!/educat|school|instruct|learning|legislation/i.test(text))throw Error("Content needs manual verification");
  const hash=await digest(encoder.encode(text)),body=Array.from(text).slice(0,145000).join("");
  let change={detail:"Page text"};
  if(s.prior&&hash!==s.prior){
   change=body===s.sample?{urgent:true,detail:"Change beyond excerpt limit. Review full document."}:compare(s.sample,body);
  }
  return {...row,digest:hash,body,...change};
 }catch(e){
  const reason=/^(HTTP \d+|Unapproved address|Redirect limit|Document over 5 MB|Incomplete PDF|Unexpected document type|Content needs manual verification)$/.test(e.message)?e.message:"Network or timeout";
  return {...row,detail:reason};
 }
}
