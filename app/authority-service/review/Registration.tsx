"use client";
import {useEffect,useRef,useState} from "react";
import {PlanBuilder} from "./PlanBuilder";
import {createPortal} from "react-dom";
import {type FileSummary,type Role,type Command,verbs,eventNames,actions,status,reminders,dateLabel} from "../registration";
import type {ReviewAction} from "../workspace";
import a from "./registration.module.css";
import s from "./review.module.css";

type Directory={items:FileSummary[];role:Role;today:string};
type Entry={seq:number;action:Command;actor?:string;capacity:Role;occurred:string;message:string;conditions:string|null;
 deadline:string|null;valid_until:string|null;framework:number|null;authority_name:string;learner:string};
type RecordView={history:Entry[];role:Role;reference:string};
const labels:Record<Command,string>={
 verify:"Evidence reviewed and how the conditions were met",suspend:"Reasons and requirements for resuming",
 resume:"Reasons for resuming",close:"Reasons for closure and outstanding matters",reopen:"Reasons for reopening",
 apply:"Learning plan and registration request",renew:"Progress and proposed learning plan",
 approve:"Reasons for approval and next steps",conditional:"Reasons for the decision and next steps",
 intervene:"What must the family address?",respond:"How have you addressed the request?",resolve:"Resolution and next steps"
};
const nextDay=(day:string)=>new Date(Date.parse(day)+86400000).toISOString().slice(0,10);

function Letter({entry:e,id,close}:{entry:Entry;id:string;close:()=>void}){
 const receipt=e.action==="apply"||e.action==="renew";
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return ()=>dialog?.close()},[]);
 return createPortal(<dialog ref={ref} aria-label={receipt?"Submission receipt":"Registration decision letter"} className={a.letter} onCancel={close}>
  <nav><button onClick={close}>Close</button><button onClick={()=>window.print()}>Print or save PDF</button></nav>
  <header><strong>{e.authority_name}</strong><small>MyLearna Governance · Fictional demonstration only</small></header>
  <p>{dateLabel(e.occurred)} · Reference {id} / {e.seq}</p>
  <h1>{eventNames[e.action]}</h1>
  {receipt?<><h2>Submission receipt · {e.learner}</h2>
   <p>Recorded {new Date(e.occurred).toISOString()} (UTC). Keep the reference above if you need to request a correction.</p>
   <h2>{labels[e.action]}</h2><p>{e.message}</p>
   <p>This copy confirms what you submitted. Check the registration history for a separate decision.</p>
  </>:<><p>Dear parent or guardian of {e.learner},</p>
  <p>We have approved the registration of {e.learner}{e.conditions?" subject to the conditions below":""}. This decision is effective from {dateLabel(e.occurred)} through {dateLabel(e.valid_until!)} inclusive.</p>
  <h2>Reasons and next steps</h2><p>{e.message}</p>
  {e.conditions&&<><h2>Conditions</h2><p>{e.conditions}</p></>}
  <p>Please submit a renewal through Governance before the expiry date. Contact the authority if you have questions about this decision.</p>
  <p>Registrar<br/>{e.authority_name}</p></>}
  <footer>Fictional record only. This document has no statutory effect.{e.framework?" Framework v"+e.framework:""}</footer>
 </dialog>,document.body);
}

function EventList({record}:{record:RecordView}){
 const [letter,show]=useState<Entry|null>(null);
 return <section className={s.card}><h2>Registration history</h2>
  {!record.history.length&&<p>No application submitted yet.</p>}
  {record.history.map(e=><article key={e.seq} className={s.sample}>
    <strong>{eventNames[e.action]}</strong>
    <small>#{e.seq} · {e.capacity} · {new Date(e.occurred).toLocaleString("en-AU",{timeZone:"UTC"})} UTC{e.framework?" · Framework v"+e.framework:""}</small>
    <p>{e.message}</p>
    {e.conditions&&<p><b>Conditions</b> · {e.conditions}</p>}
    {e.deadline&&<p>{e.action==="conditional"?"Condition check due":"Response due"} {dateLabel(e.deadline)}</p>}
    {(e.action==="apply"||e.action==="renew")&&<button className={s.link} onClick={()=>show(e)}>View submission receipt · #{e.seq}</button>}
    {e.valid_until&&<><p>Valid through {dateLabel(e.valid_until)}</p>
      <button className={s.link} onClick={()=>show(e)}>View decision letter · #{e.seq}</button></>}
    {e.actor&&<details><summary>Audit details</summary><small>Actor ID · {e.actor}</small><small>Enrolment · {record.reference}</small></details>}
  </article>)}
  {letter&&<Letter entry={letter} id={record.reference} close={()=>show(null)}/>}
 </section>;
}

function FileActions({file,role,today,busy,submit}:{file:FileSummary;role:Role;today:string;busy:boolean;submit:(cmd:Command,values:FormData)=>void}){
 const [command,select]=useState<Command|null>(null);
 const [plan,setPlan]=useState("");
 const documenting=command==="apply"||command==="renew";
 const options=actions(file,role);
 const decision=command==="approve"||command==="conditional";
 if(!command)return <div className={s.actions}>
  {options.map(c=><button key={c} disabled={busy} className={["intervene","suspend","close"].includes(c)?s.secondary:s.primary} onClick={()=>{setPlan("");select(c)}}>{verbs[c]}</button>)}
  {!options.length&&<p>{!file.version?"Waiting for a guardian to apply.":"No action required from you at present."}</p>}
 </div>;
 return <form onSubmit={e=>{
   e.preventDefault();
   if(!busy&&window.confirm(verbs[command]+" for "+file.name+" with "+file.authority+"? This will be added to the shared history."))submit(command,new FormData(e.currentTarget));
 }}>
  <fieldset disabled={busy}><h3>{verbs[command]}</h3>
   {command==="conditional"&&<p>The condition check uses the authority’s review period, capped at the registration expiry date.</p>}
   <p>Visible to the guardian and authorised staff. Use fictional details only.</p>
   {documenting&&<p>{command==="renew"?"Describe progress since the last plan and any changes. ":""}You might include learning goals, planned activities and how you will document progress. Check your authority’s instructions.</p>}
   {documenting&&<details><summary>Planning prompts for your {command==="renew"?"renewal":"application"}</summary>
    <ul>{command==="renew"&&<li>Which goals did you meet? Describe a work sample and what you will change next.</li>}
    <li>Which skills will the learner practise and how often?</li>
    <li>What resources or adjustments will help them participate?</li>
    <li>What will you collect and when will you review progress?</li></ul>
    <small>Optional prompts. Only your response below goes into the shared history.</small>
   </details>}
   {documenting&&<PlanBuilder file={file} renew={command==="renew"} plan={plan} update={setPlan}/>}
   <label>{labels[command]}<textarea value={documenting?plan:undefined} onChange={e=>{if(documenting)setPlan(e.target.value)}} name="message" required maxLength={2400} rows={5}/></label>
   {documenting&&<small>{2400-plan.length} characters remaining · Save or print a receipt from registration history after submission.</small>}
   {documenting&&<details><summary>Preview {command==="renew"?"renewal":"application"} for {file.name}</summary>
    <p>{file.authority}{file.expiry?" · Current expiry "+dateLabel(file.expiry):""}</p>
    <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{plan.trim()||"Enter your plan above to preview it."}</p>
    <small>Only the text above accompanies this request. Your private portfolio is separate.</small></details>}
   {command==="conditional"&&<label>Conditions of registration<textarea name="conditions" required maxLength={1200} rows={3}/></label>}
   {(decision||command==="intervene")&&<label>{decision?"Registration valid through":"Response due"} (UTC)
     <input name="date" type="date" required min={nextDay(decision&&file.expiry&&file.expiry>today?file.expiry:today)}/></label>}
   {["suspend","close","resume","reopen"].includes(command)&&<label className={s.check}>
    <input required type="checkbox"/>I understand this changes registration only. Evidence access and existing dates remain unchanged. Outstanding work returns on reopening or resuming.
   </label>}
   {decision&&<label className={s.check}><input required type="checkbox"/>I have reviewed the application and authorise this decision and its letter.</label>}
   <div className={s.actions}><button type="button" className={s.link} onClick={()=>select(null)}>Cancel</button>
    <button className={s.primary}>{decision?"Record decision":verbs[command]}</button></div>
  </fieldset>
 </form>;
}

export function Registrations({action,visible,open,initialId}:{action:ReviewAction;visible:boolean;open:()=>void;initialId?:string}){
 const target=useRef(initialId);
 const [data,set]=useState<Directory|null>(null),[record,show]=useState<RecordView|null>(null);
 const [filter,choose]=useState("All"),[query,search]=useState("");
 const [note,say]=useState(""),[busy,lock]=useState(false),[revision,reload]=useState(0);
 const epoch=useRef(0),pending=useRef(false);
 const file=data?.items.find(f=>f.id===record?.reference);
 useEffect(()=>{
   let disposed=false;
   async function load(){
    if(disposed||pending.current||document.hidden)return;
    const n=++epoch.current;
    try{
     const result=await action("registration",{command:"list"});
     if(disposed||n!==epoch.current)return;
     if(result.error||!result.data)throw Error();
     const directory=result.data as Directory;
     set(directory);
     show(previous=>{
       if(!previous)return null;
       const row=directory.items.find(f=>f.id===previous.reference);
       return row?.version===previous.history.length&&previous.role===directory.role?previous:null;
     });
    }catch{if(!disposed&&n===epoch.current){set(null);show(null);say("Registration access could not be verified. Reload to retry.")}}
   }
   const change=()=>{if(document.hidden){epoch.current++;show(null);set(null);lock(false);pending.current=false}else void load()};
   void load();
   document.addEventListener("visibilitychange",change);
   const timer=window.setInterval(load,60000);
   return ()=>{disposed=true;clearInterval(timer);document.removeEventListener("visibilitychange",change)};
 },[action,revision]);
 async function run(f:FileSummary,command:Command|"read",values?:FormData){
   if(pending.current)return;
   const message=String(values?.get("message")??"").trim();
   if(values&&(!message||command==="conditional"&&!String(values.get("conditions")??"").trim())){say("Complete all required fields.");return}
   const n=++epoch.current;
   pending.current=true;lock(true);say("");
   try{
    const r=await action("registration",{command,id:f.id,version:f.version,message:message||null,
     conditions:values?.get("conditions")??null,date:values?.get("date")??null});
    if(n!==epoch.current)return;
    if(r.error||!r.data)throw Error();
    const result=r.data as RecordView;
    if(result.reference!==f.id||result.role!==data?.role||result.history.length!==f.version+(values?1:0))throw Error();
    if(values){
      const directory=await action("registration",{command:"list"});
      if(n!==epoch.current)return;
      const next=directory.data as Directory;
      if(directory.error||!next||next.role!==result.role||next.items.find(row=>row.id===f.id)?.version!==result.history.length)throw Error();
      set(next);say("Recorded. The shared history has been updated.");
    }
    show(result);
   }catch{if(n===epoch.current){show(null);say("Unable to confirm this step. Reopen the record and check the history before retrying.");reload(v=>v+1)}}
   finally{if(n===epoch.current){pending.current=false;lock(false)}}
 }
 useEffect(()=>{
   if(!visible||!data||!target.current)return;
   const current=data.items.find(row=>row.id===target.current);
   target.current=undefined;
   if(current)void run(current,"read");
   // Only open once on arrival from the family dashboard.
   // eslint-disable-next-line react-hooks/exhaustive-deps
 },[data,visible]);
 const rows=data?.items??[];
 const alerts=data?rows.filter(f=>reminders(f,data.today).length):[];
 if(!visible)return alerts.length?<div className={a.warning}><button className={s.link} onClick={()=>{choose("Reminders");search("");show(null);open()}}>Registration reminders · {alerts.length} {alerts.length===1?"learner":"learners"} →</button></div>:null;
 if(!data)return <p role="status">{note||"Loading registrations…"} {note&&<button className={s.link} onClick={()=>{say("");reload(v=>v+1)}}>Retry</button>}</p>;
 const groups:Record<string,FileSummary[]>={All:rows,Pending:rows.filter(f=>f.pending&&(!f.phase||f.phase==="open")),Reminders:alerts,
  Interventions:rows.filter(f=>f.intervention&&(!f.phase||f.phase==="open")),
  Conditions:rows.filter(f=>f.check_due&&f.phase==="open"),
  Escalated:rows.filter(f=>f.escalated),Suspended:rows.filter(f=>f.phase==="suspended"),Closed:rows.filter(f=>f.phase==="closed")};
 const matches=groups[filter].filter(f=>(f.name+" "+f.authority).toLowerCase().includes(query.trim().toLowerCase()));
 return <>
  <div className={s.title}><div><h1>Registrations</h1><p>Fictional records only · Dates use UTC · Reminders appear here from 30 days before expiry.</p></div>
    <button className={s.link} disabled={busy} onClick={()=>{show(null);say("");reload(v=>v+1)}}>{file?"Back to registrations":"Refresh"}</button></div>
  {note&&<p role="status" className={s.note}>{note}</p>}
  {file&&record?<div className={s.columns}><section className={s.card}>
    <h2>{file.name}</h2><small>{file.authority}</small>
    <p>{status(file,data.today)}{file.expiry?" · Expiry "+dateLabel(file.expiry):""}</p>
    {file.phase&&file.phase!=="open"&&<p>Registration actions are paused. The original dates remain on file.</p>}
    {file.escalated&&<p className={a.warning}>Escalated for registrar review</p>}
    {file.check_due&&<p>Condition check due {dateLabel(file.check_due)}. The registrar must verify the conditions before another approval.</p>}
    {file.intervention&&<p className={a.warning}>{file.intervention==="respond"?"Response received":"Intervention open"} · Due {dateLabel(file.deadline!)}</p>}
    <FileActions key={file.id+":"+record.history.length} file={file} role={data.role} today={data.today} busy={busy} submit={(c,v)=>void run(file,c,v)}/>
  </section><EventList record={record}/></div>:
  <section className={s.card}>
    <div className={s.actions}>{Object.entries(groups).map(([label,items])=><button className={filter===label?s.primary:s.secondary} aria-pressed={filter===label} key={label} onClick={()=>choose(label)}>{label} · {items.length}</button>)}</div>
    <label>Search registrations<input type="search" value={query} placeholder="Learner or authority" onChange={e=>search(e.target.value)}/></label>
    {!matches.length&&<p>No matching registrations.</p>}
    {matches.map(f=><button className={a.row} disabled={busy||f.invited} key={f.id} onClick={()=>void run(f,"read")}>
      <span><strong>{f.name}</strong><small>{f.authority}</small></span>
      <span>{status(f,data.today)}{f.expiry&&<small>Expiry {dateLabel(f.expiry)}</small>}
      {reminders(f,data.today).map(t=><b className={a.flag} key={t}>{t}</b>)}
      {f.deadline&&f.intervention&&<small>Response due {dateLabel(f.deadline)}</small>}</span>
      <span>{f.invited?"Invitation pending":"Open →"}</span>
    </button>)}
  </section>}
 </>;
}
