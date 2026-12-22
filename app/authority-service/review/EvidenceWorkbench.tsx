"use client";
import {useEffect,useState,useRef} from "react";
import type {ReviewAction} from "../workspace";
import {matches,parseDrafts,readEvidence,safe,type Entry,type Draft} from "./evidenceDrafts";
import {secondary,observations} from "./transport26";
import c from "./workbench.module.css";

const queues=["Monitoring failures","Legislative gaps","Latest changes","Document comparisons","My drafts","All records","Secondary HTTPS","Reconciled research"];
const reason:Record<string,string>={
 "HTTP 403":"Access denied. Check publisher-supported distribution options.",
 "HTTP 404":"Check the replacement edition against the missing document.",
 "HTTP 202":"Await a complete publication at the delayed check.",
 "TLS connection failed":"Secure retrieval failed. Verify the publisher certificate chain.",
 "Unlisted redirect host blocked":"Check the official publication address. Keep validation redirects blocked."
};
type Pending={text:string;url:string;original:string;version:number;stamp?:string};
export function EvidenceWorkbench({action,preview}:{action?:ReviewAction;preview?:Entry[]}){
 const [rows,setRows]=useState<Entry[]>(preview||[]),[queue,choose]=useState(0),[search,find]=useState(""),[region,scope]=useState(""),[id,pick]=useState("");
 const [drafts,commit]=useState(new Map<string,Draft>()),[pending,edit]=useState(new Map<string,Pending>());
 const [changed,dirty]=useState(false),[message,say]=useState(""),[busy,wait]=useState(false),[cycle,reload]=useState(0);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  if(!action)return;
  let live=true;wait(true);
  readEvidence(action).then(next=>{
   if(!live)return;
   setRows(next);say("Current register loaded.");
  }).catch(()=>{if(live){setRows([]);say("Register unavailable. Check your workspace access and refresh. Export any drafts before leaving.")}})
  .finally(()=>{if(live)wait(false)});
  return ()=>{live=false};
 },[action,cycle]);
 useEffect(()=>{
  if(!changed&&!pending.size)return;
  const leave=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=""};
  window.addEventListener("beforeunload",leave);return ()=>window.removeEventListener("beforeunload",leave);
 },[changed,pending]);
 const originals=rows.filter(x=>!x.law&&!x.id.endsWith("-P22")),issues=originals.filter(x=>x.issue);
 const visible=rows.filter(x=>(!region||x.j===region)&&[x.id,x.title,x.j,x.detail,x.note].join(" ").toLowerCase().includes(search.toLowerCase().trim())&&
  [x.issue,x.law&&!x.reconciled,x.outcome==="changed",x.comparison,drafts.has(x.id)||pending.has(x.id),true,!!secondary(x),x.reconciled][queue]);
 const r=visible.find(x=>x.id===id)||visible[0],d=r&&drafts.get(r.id),tmp=r&&pending.get(r.id);
 const value=tmp||d?.edits.at(-1)||{text:"",url:""};
 const independent=r&&secondary(r);
 const check=independent&&r.secondary;
 const stale=!!(r&&d&&!matches(r,d));
 function update(patch:{text?:string;url?:string}){
  edit(new Map(pending).set(r.id,{text:value.text,url:value.url,...patch,version:r.v,original:r.url,stamp:r.stamp}));say("");
 }
 function discard(){const m=new Map(pending);m.delete(r.id);edit(m)}
 function save(){
  if(!r||!tmp||stale)return;
  const url=tmp.url.trim(),text=tmp.text.trim();
  if((url&&!safe(url))||(!text&&!url)){say("Enter a note or a valid HTTPS address.");return}
  if(tmp.original!==r.url||tmp.version!==r.v||tmp.stamp!==r.stamp){say("Source changed. Discard the pending edit and compare again.");return}
  const edits=d?.edits.slice()||[];
  if(edits.length>=30){say("30 revisions reached. Export the draft first.");return}
  edits.push({url,text,when:new Date().toISOString()});
  commit(new Map(drafts).set(r.id,{id:r.id,original:r.url,version:r.v,stamp:r.stamp,edits}));
  discard();dirty(true);say("Revision saved in this tab. Export to keep a copy.");
 }
 function undo(){
  if(!d||tmp)return;
  const m=new Map(drafts);
  if(d.edits.length===1)m.delete(d.id);else m.set(d.id,{...d,edits:d.edits.slice(0,-1)});
  commit(m);dirty(true);say("Last revision removed.");
 }
 function download(){
  if(pending.size){choose(4);scope("");find("");pick(Array.from(pending.keys())[0]);say("Save or discard pending changes first.");return}
  const body=JSON.stringify({format:"mylearna-drafts-1",records:Array.from(drafts.values())},null,2);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([body],{type:"application/json"}));
  a.download="MyLearna-drafts.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  dirty(false);say("Export requested. Check the file before closing.");
 }
 async function upload(file:File){
  try{
   if(file.size>40000000)throw Error();
   const batch=parseDrafts(await file.text(),rows,new Set([...drafts.keys(),...pending.keys()]));
   commit(new Map([...drafts,...batch]));choose(4);find("");scope("");say(batch.size+" imported. Check all wording against the current edition.");
  }catch{say("Import refused. Check duplicate drafts, format, URLs and editions. No changes applied.")}
 }
 return <section className={c.shell} aria-label="Evidence workbench">
  <small>MYLEARNA GOVERNANCE · {preview?"PREVIEW · 22 DEC 2026 · RUNS 230–236":"RESEARCH DRAFTS"}</small>
  <h2>Evidence workbench</h2>
  <p>Compare publications and prepare revisions. Drafts stay in this tab and cannot change rules or approvals. Export before leaving. Use public information only.</p>
  {!!rows.length&&<div className={c.metrics}>
   <span><strong>{originals.length-issues.length} / {originals.length}</strong> originals retrieved</span>
   <span><strong>{issues.length}</strong> issues</span>
   <span><strong>{issues.filter(x=>x.secondary?.result==="matched").length}</strong> with secondary matches</span><span><strong>{rows.filter(x=>x.law&&!x.reconciled).length}</strong> legislative gaps</span>
   <span><strong>{issues.filter(x=>x.secondary?.result!=="matched").length}</strong> without a secondary match</span>
   <span><strong>{rows.filter(x=>x.id.endsWith("-P22")).length}</strong> supplemental</span></div>}
  <div className={c.tools}>
   {action&&<button disabled={busy||!!pending.size} onClick={()=>reload(x=>x+1)}>Refresh evidence</button>}
   <button disabled={!rows.length||busy} onClick={()=>input.current?.click()}>Import drafts</button>
   <input ref={input} type="file" hidden accept=".json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(f)}}/>
   <button className={c.main} onClick={download}>Export drafts</button><span>{drafts.size} drafts · {pending.size} unsaved</span>
  </div>
  <p role="status">{busy?"Loading evidence…":message}</p>
  <div className={c.tools}>
   <select aria-label="Queue" value={queue} onChange={e=>{choose(+e.target.value);scope("");find("")}}>{queues.map((x,i)=><option key={x} value={i}>{x}</option>)}</select>
   <select aria-label="Jurisdiction" value={region} onChange={e=>scope(e.target.value)}><option value="">All jurisdictions</option>{[...new Set(rows.map(x=>x.j))].sort().map(j=><option key={j}>{j}</option>)}</select>
   <input aria-label="Search evidence" placeholder="Search evidence" type="search" value={search} onChange={e=>find(e.target.value)}/>{visible.length} records
  </div>
  <div className={c.body}><div className={c.list} role="group" aria-label="Publications">
   {visible.map(x=><button key={x.id} aria-current={x.id===r?.id} onClick={()=>pick(x.id)}>
    <small>{x.j} · {x.secondary?"HTTPS "+x.secondary.result+" · ":""}{x.reconciled?"Confirmation pending":x.law?"Open evidence":x.issue?x.detail:x.outcome}{pending.has(x.id)?" · Unsaved":drafts.has(x.id)?" · Draft":""}</small>{x.title}</button>)}
  </div>
  {r?<article key={r.id}><small>{r.id} · {r.law?"Legislative evidence":"Edition "+r.v} {r.observed&&" · "+r.observed.slice(0,10)}</small>
   <h3>{r.title}</h3>
   {safe(r.url)&&<a href={r.url} target="_blank" rel="noreferrer">Original publication ↗</a>}
   <div className={c.note}><strong>{r.detail}</strong><br/>{r.question||reason[r.detail]||"Check the document scope and edition."}</div>
   {independent&&<div className={c.transport}>
    <strong>Secondary HTTPS · {check?.result??"No observation"}</strong>
    {check&&<><p>{check.observed.slice(0,19).replace("T"," ")} UTC · {preview?"Saved snapshot":"At last refresh"}</p>
     {/^[0-9]+$/.test(check.job)&&/^[0-9]+$/.test(check.run??"50968872318")&&<a href={"https://github.com/spbint/edudecks/actions/runs/"+(check.run??"50968872318")+"/job/"+check.job} target="_blank" rel="noreferrer">Windows verification job ↗</a>}
     <p>{check.result==="matched"?(r.j==="GB-SCT"?"The visible text matched the previous successful primary observation. Links and raw HTML are separately fingerprinted.":"The original URL returned the expected file."):check.result==="expired"?"The last result is older than 30 hours.":check.result==="different"?"Compare the returned edition before relying on it.":"No verified document returned."} The primary result and release controls are unchanged.</p>
     <small>Observed {r.j==="GB-SCT"?"visible-text ":""}SHA-256 · {check.digest||"Unavailable"}</small>
     {r.j==="US-NY"&&check.result==="different"&&<p>
      Compare the NY29 text and link results in the verification job with the <a href="https://github.com/spbint/edudecks/actions/runs/50986402521" target="_blank" rel="noreferrer">22 December comparison</a>.
      The original byte mismatch remains open even when these later observations agree.
     </p>}</>}
   </div>}
   {independent&&r.j!=="GB-SCT"&&<details><summary>Earlier HTTPS checks · 22 December 2026</summary>
    <p>{r.j==="US-CT"?"Two identical PDFs and one timeout.":"Three identical HTML responses."} These Windows results do not change hosted monitoring status.</p>
    <small>SHA-256 · {independent.hash}</small>
    {observations.map((n,i)=><a key={n} href={"https://github.com/spbint/edudecks/actions/runs/"+n} target="_blank" rel="noreferrer">Check {i+1} ↗ </a>)}
   </details>}
   {r.note&&<p>{r.note}</p>}{r.comparison&&<p>Available for comparison · {r.comparison}</p>}
   {!!r.refs.length&&<details><summary>Supporting evidence ({r.refs.length})</summary><ul>{r.refs.map((x,i)=><li key={i}>{safe(x.url)&&<a target="_blank" rel="noreferrer" href={x.url}>{x.tag} ↗</a>}</li>)}</ul></details>}
   {stale&&<p role="alert">Edition changed. Export the previous draft before removing its revisions.</p>}
   <label>Proposed publication URL<input type="url" maxLength={2000} disabled={stale} value={value.url} onChange={e=>update({url:e.target.value})}/></label>
   <label>Proposed wording and evidence notes<textarea disabled={stale} maxLength={6000} value={value.text} onChange={e=>update({text:e.target.value})}/></label>
   <div className={c.tools}><button className={c.main} disabled={busy||!tmp||stale} onClick={save}>Save revision</button>
    <button disabled={!d||!!tmp} onClick={undo}>Undo revision</button><button disabled={!tmp} onClick={discard}>Discard unsaved text</button></div>
   {d&&<details><summary>Revision history ({d.edits.length})</summary>{d.edits.map((x,i)=><p key={i}>{x.when} · {x.url} {x.text}</p>)}</details>}
  </article>:<p>No matching records.</p>}</div>
 </section>;
}
