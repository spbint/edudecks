"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {ReviewAction} from "../workspace";
import {displayTime,overview,summary,timeline,type CaseRecord,type Item} from "../caseRecord";
import {verifiedBytes} from "../correspondence";
import {matchesSeal,type Integrity} from "./integrity";
import type {Case} from "./queue";
import s from "./review.module.css";
import a from "./overview.module.css";
import c from "./cases.module.css";

function download(blob:Blob,name:string){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(blob);link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function Files({item,record,action}:{item:Item;record:CaseRecord;action:ReviewAction}){
 const [error,fail]=useState(false);
 const [loading,lock]=useState(false);
 const mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);
 const count=item.message?.kind?1:item.review?record.sources?.[item.review]?.files??0:0;
 if(!count)return null;
 async function save(i:number){
  lock(true);fail(false);
  try{
   const message=item.message;
   const res=message?await action("correspondence",{id:record.id,command:"file",details:{target:message.id}}):
    await action("files",{p_enrolment_id:record.id,p_revision:item.review});
   if(res.error||!res.data)throw Error();
   type Binary={content:string;kind:string;digest:string};
   const receipt=res.data as {integrity?:Integrity;files:Binary[]};
   if(!message&&!matchesSeal(record.seals?.[item.review!],receipt.integrity))throw Error();
   const file=message?res.data as Binary:receipt.files[i];
   if(!["pdf","png"].includes(file.kind)||!file.digest||
     (message&&(message.digest!==file.digest||message.kind!==file.kind)))throw Error();
   const bytes=await verifiedBytes(file.content,file.digest);
   if(mounted.current)download(new Blob([bytes],{type:"application/octet-stream"}),
    "case-"+record.id.slice(0,8)+"-"+(message?message.id:item.review)+"-"+(i+1)+"."+file.kind);
  }catch{fail(true)}finally{lock(false)}
 }
 return <div>{Array.from({length:count},(_,i)=><button key={i} className={s.link} disabled={loading} onClick={()=>void save(i)}>
  Download attachment {i+1} · unscanned</button>)}{error&&<p role="alert">File unavailable or verification failed. Refresh the case.</p>}</div>
}

function RecordView({record:r,action}:{record:CaseRecord;action:ReviewAction}){
 const [filter,select]=useState("All");
 const [reverse,flip]=useState(false);
 const o=overview(r);
 const events=timeline(r);
 const current=r.reviews?.filter(e=>e.action==="request").at(-1);
 const rows=events.filter(e=>filter==="All"||e.area===filter);
 if(reverse)rows.reverse();
 const visit=r.visits?.[0];
 return <>
  <div className={c.grid}>
   <section className={s.card}><h2>Learner and family</h2>
    <p><strong>{r.name}</strong><br/>{r.authority}</p>
    <p>Guardian contact · {r.contact}</p>
    <p>Opened · {displayTime(r.opened)}<br/>{r.accepted?"Accepted · "+displayTime(r.accepted):"Awaiting guardian acceptance"}</p>
    <small>Assigned to you · File {r.id}</small>
   </section>
   <section className={s.card}><h2>Registration</h2>
    <p><strong>{o.registrationState}</strong></p>
    {o.decision&&<p>Valid until {o.decision.valid_until} UTC</p>}
    {o.decision?.conditions&&<p className={c.text}>Conditions · {o.decision.conditions}</p>}
    <h2>Evidence review</h2><p>{o.stage} · {o.samples} shared samples</p>
    {current&&<p>Latest focus · {current.data.focus}</p>}
    <small>Only evidence shared with the authority is shown.</small>
   </section>
  </div>
  <section className={s.card}><h2>Obligations and key dates</h2>
   {!o.work.length&&<p>No outstanding items or dates recorded.</p>}
   {o.work.map((w,i)=><div key={i} className={c.line}><span>{w.label}</span>
    <strong className={w.late?c.late:undefined}>{w.late?"Overdue · ":""}{w.date?w.date+" UTC":"No deadline"}</strong></div>)}
   {visit&&["move","schedule","follow"].includes(visit.action)&&<p>Appointment · {displayTime(visit.starts)}</p>}
   {visit?.details.plan&&<p>Visit action · {visit.details.plan}</p>}
   {r.plans?.map((p,i)=><p key={i}>{p.focus} · planned {p.opens} to {p.due} UTC</p>)}
  </section>
  <section className={s.card}><div className={s.title}><h2>Case timeline</h2>
   <button className={s.link} onClick={()=>flip(!reverse)}>{reverse?"Show newest first":"Show oldest first"}</button></div>
   <nav aria-label="Case history filters" className={a.tabs}>
    {["All","Enrolment","Registration","Evidence","Visits","Messages","Private notes"].map(k=>
     <button key={k} aria-pressed={filter===k} onClick={()=>select(k)}>{k} ({k==="All"?events.length:events.filter(e=>e.area===k).length})</button>)}
   </nav>
   {!rows.length&&<p>No entries in this section.</p>}
   {rows.map((e,i)=><details key={filter+reverse+i} className={e.area==="Private notes"?c.note:c.event}>
    <summary><span>{e.area} · {displayTime(e.at)}</span><strong>{e.label}</strong></summary>
    <p>Recorded by {e.by}</p>
    {e.lines?.filter(Boolean).map((line,j)=><p key={j} className={c.text}>{line}</p>)}
    <Files item={e} record={r} action={action}/>
   </details>)}
  </section>
 </>;
}

export function FileView({id,action,back,label="Learner cases"}:{label?:string;id:string;action:ReviewAction;back:()=>void}){
 const [record,set]=useState<CaseRecord|null>(null);
 const [failed,fail]=useState(false);
 const [preview,show]=useState(false);
 const epoch=useRef(0);
 const load=useCallback(async(mode:"view"|"preview"|"download"="view")=>{
  const token=++epoch.current;
  set(null);fail(false);
  if(document.hidden)return;
  try{
   const res=await action("case_record",{id});
   if(token!==epoch.current)return;
   const r=res.data as CaseRecord;
   if(res.error||r?.id!==id)throw Error();
   set(r);show(mode!=="view");
   if(mode==="download")download(new Blob([summary(r)],{type:"text/plain;charset=utf-8"}),"learner-case-"+id.slice(0,8)+".txt");
  }catch{if(token===epoch.current)fail(true)}
 },[action,id]);
 useEffect(()=>{
  void load();
  const refresh=()=>void load();
  document.addEventListener("visibilitychange",refresh);
  return ()=>{epoch.current++;document.removeEventListener("visibilitychange",refresh)};
 },[load]);
 return <article className={c.page}>
  <div className={s.actions}>
   <button className={s.link} onClick={back}>← {label}</button>
   <button className={s.link} onClick={()=>void load()}>Refresh case</button>
   {record&&(preview?<><button className={s.secondary} onClick={()=>show(false)}>Full record</button>
    <button className={s.link} onClick={()=>void load("download")}>Download TXT</button>
    <button className={s.primary} onClick={()=>window.print()}>Print / Save PDF</button></>:
    <button className={s.primary} onClick={()=>void load("preview")}>Preview summary</button>)}
  </div>
  {!record?(failed?<p role="alert">The case is unavailable or could not be verified. Check the assignment and refresh.</p>:
    <p role="status">Checking case access…</p>):<>
   <div className={preview?c.hide:c.screen}>
    <div><h1>{record.name}</h1><p>Fictional case · Last checked {displayTime(record.asOf)}</p></div>
    {!preview&&<RecordView record={record} action={action}/>}
   </div>
   <section className={preview?c.summary:c.paper}><pre>{summary(record)}</pre></section>
  </>}
 </article>
}

export function CaseDesk({rows,action,review}:{rows:Case[];action:ReviewAction;review?:(id:string)=>void}){
 const [id,choose]=useState("");
 const [query,search]=useState("");
 const files=rows.filter(r=>r.role==="officer"&&r.state!=="closed");
 const shown=files.filter(r=>[r.learner,r.id,r.focus].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 if(id&&files.some(r=>r.id===id))return <FileView key={id} id={id} action={action} back={()=>choose("")}/>;
 return <section className={s.card}>
  <h1>Learner cases</h1><p>Open enrolments assigned to you · Fictional records only</p>
  <label>Find by learner, file reference or review focus<input type="search" value={query} onChange={ev=>search(ev.target.value)}/></label>
  {!shown.length&&<p>{query?"No matching cases.":"No open cases assigned to you."}</p>}
  {shown.map(r=><div key={r.id} className={c.caseRow}>
    <div><strong>{r.learner}</strong><small>{r.authority} · {r.id.slice(0,8)}</small>
      {r.focus&&<small>{r.focus}</small>}</div>
    <div className={s.actions}>
      <button className={s.secondary} aria-label={"View record for "+r.learner} onClick={()=>choose(r.id)}>View record</button>
      {review&&r.state!=="invite"&&<button className={s.primary} aria-label={"Open review for "+r.learner} onClick={()=>review(r.id)}>Open review →</button>}
    </div>
  </div>)}
 </section>
}
