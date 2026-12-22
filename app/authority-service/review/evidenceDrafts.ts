import type {ReviewAction} from "../workspace";

export type Transport={job:string;run?:string;observed:string;result:string;digest:string|null};
export type Entry={secondary?:Transport|null;id:string;j:string;v:number;url:string;title:string;detail:string;
 issue?:boolean;law?:boolean;reconciled?:boolean;outcome?:string;observed?:string;note?:string;question?:string;
 refs:{url:string;tag:string}[];comparison?:string;stamp?:string};
export type Edit={text:string;url:string;when:string};
export type Draft={id:string;version:number;original:string;stamp?:string;edits:Edit[]};
type Source={secondary?:Transport|null;source_id:string;jurisdiction:string;version:number;url:string;title:string;detail:string|null;
 stale:boolean;outcome:string;observed:string};
type Region={name:string;jurisdiction:string;audit?:{stamp:string;checkpoint?:{currency?:{
 gapReview?:string;review:string;reviewQuestion:string;citation:string;sources:string[]}}}};
type Candidate={source:string;options:{source:string;eligible:boolean}[]};
export const safe=(s:string)=>{try{const u=new URL(s);return /^https:\/\//i.test(s)&&!u.username&&!u.password&&!!u.hostname}catch{return false}};
export function matches(r:Entry,d:Draft){
 return r.id===d.id&&r.v===d.version&&r.url===d.original&&(!d.stamp||d.stamp===r.stamp);
}
export function parseDrafts(raw:string,rows:Entry[],occupied:Set<string>){
 const data=JSON.parse(raw);
 if(data?.format!=="mylearna-drafts-1"||!Array.isArray(data.records)||data.records.length>rows.length)throw Error();
 const next=new Map<string,Draft>();
 for(const d of data.records){
  const r=rows.find(x=>x.id===d.id);
  if(!r||!matches(r,d)||occupied.has(r.id)||next.has(r.id)||!Array.isArray(d.edits)||!d.edits.length||d.edits.length>30)throw Error();
  const edits=d.edits.map(({text,url,when}:Edit)=>{
   if(typeof text!=="string"||text.length>6000||typeof url!=="string"||url.length>2000||(url&&!safe(url))||
    (!text.trim()&&!url)||typeof when!=="string"||new Date(when).toISOString()!==when)throw Error();
   return {text,url,when};
  });
  next.set(r.id,{id:r.id,original:r.url,version:r.v,stamp:r.stamp,edits});
 }
 return next;
}
// Only the two existing read operations are available. Never send proposed URLs or draft text to the server.
export async function readEvidence(action:ReviewAction):Promise<Entry[]>{
 const [watch,library]=await Promise.all([action("surveillance",{}),action("knowledge",{})]);
 const data=watch.data as {sources:Source[];recovery:Candidate[]}|null;
 if(watch.error||library.error||!Array.isArray(data?.sources)||!data.sources.length||!Array.isArray(library.data)||!library.data.length)throw Error();
 const result:Entry[]=data.sources.map(s=>{
  const match=data.recovery?.find(x=>x.source===s.source_id)?.options.filter(x=>x.eligible)??[];
  const refs=data.sources.filter(x=>x.jurisdiction===s.jurisdiction&&x.source_id!==s.source_id&&safe(x.url))
    .map(x=>({url:x.url,tag:(match.some(m=>m.source===x.source_id)?"Comparison · ":"Context · ")+x.title}));
  return {secondary:s.secondary,id:s.source_id,j:s.jurisdiction,v:s.version,url:s.url,title:s.title,issue:s.stale||s.outcome==="failed",
   outcome:s.outcome,detail:s.detail||"Awaiting observation",observed:s.observed,refs,
   comparison:match.length?match.map(m=>m.source).join(", "):undefined};
 });
 for(const region of library.data as Region[]){
  const c=region.audit?.checkpoint?.currency;
  if(!c?.gapReview||!(c.gapReview.startsWith("Open")||c.gapReview.startsWith("Research reconciled")))continue;
  const urls=c.sources.filter(safe);
  result.push({id:"LAW-"+region.jurisdiction,j:region.jurisdiction,v:1,law:true,reconciled:c.gapReview.startsWith("Research reconciled"),stamp:region.audit?.stamp,
   title:region.name+" · "+c.citation,detail:c.gapReview,note:c.review,question:c.reviewQuestion,
   url:urls[0]||"",refs:urls.slice(1).map(url=>({url,tag:new URL(url).hostname+" · "+new URL(url).pathname.split("/").pop()}))});
 }
 if(new Set(result.map(x=>x.id)).size!==result.length)throw Error();
 return result;
}
