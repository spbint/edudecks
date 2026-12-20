"use client";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {agenda,booked,localDay,options,titles,type Command,type Entry,type VisitCase} from "../visits";
import type {ReviewAction} from "../workspace";
import s from "./review.module.css";
import a from "./overview.module.css";
import v from "./visits.module.css";

type Result={cases:VisitCase[];today:string};
const when=(value:string)=>new Date(value).toLocaleString("en-AU",{
 day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const historyLabels={schedule:"Scheduled",move:"Rescheduled",cancel:"Appointment cancelled",
 record:"Visit recorded",follow:"Follow-up scheduled",resolve:"Action plan resolved"};

function RecordBody({entry:e}:{entry:Entry}){
 const d=e.details;
 return <div className={v.body}>
  <p>Appointment · {when(e.starts)}<br/>Officer at this revision · {e.officer_name}</p>
  {d.note&&<p>{d.note}</p>}
  <ol>{e.checklist.map((item,i)=><li key={i}>{item}{d.answers&&<strong> · {d.answers[i]}</strong>}</li>)}</ol>
  {d.observations&&<><h3>Observations</h3><p>{d.observations}</p><h3>Evidence reviewed</h3><p>{d.evidence}</p></>}
  {d.plan&&<><h3>Corrective action · due {d.due} UTC</h3><p>{d.plan}</p></>}
 </div>
}

function Editor({command,file,guidance,save,busy,back}:{command:Command;file:VisitCase;guidance?:string;
 save:(details:Record<string,unknown>)=>void;busy:boolean;back:()=>void}){
 const prior=file.history[0];
 const [required,setRequired]=useState(false);
 const scheduling=command==="schedule"||command==="follow";
 const note=command==="resolve"?"How was the action verified?":command==="cancel"?"Reason for cancellation":
   command==="move"?"Reason for rescheduling":"Purpose of home visit";
 function submit(ev:FormEvent<HTMLFormElement>){
  ev.preventDefault();
  const form=new FormData(ev.currentTarget);
  const data:Record<string,unknown>=Object.fromEntries(form);
  if(data.starts)data.starts=new Date(String(data.starts)).toISOString();
  if(data.items)data.items=String(data.items).split("\n").map(t=>t.trim()).filter(Boolean);
  if(command==="record")data.answers=form.getAll("answers");
  save(data);
 }
 return <form onSubmit={submit} className={s.card}>
  <h2>{titles[command]}</h2>
  <fieldset disabled={busy}>
   {(scheduling||command==="move")&&<label>Start in {Intl.DateTimeFormat().resolvedOptions().timeZone} · 60 minutes
    <input required type="datetime-local" name="starts"/>
    {command==="schedule"&&<small>You can also log a visit that started within the last 24 hours.</small>}</label>}
   {scheduling&&<label>Inspection checklist · one item per line, up to 15
    <textarea required rows={5} name="items" maxLength={4500} defaultValue={command==="follow"?prior.checklist.join("\n"):
      ["Review learning plan","Inspect recent work samples",guidance||"Discuss progress and support"].join("\n")}/></label>}
   {command==="record"?<>
    {prior.checklist.map((item,i)=><label key={i}>{item}
      <select required name="answers" defaultValue="" onChange={ev=>setRequired(new FormData(ev.currentTarget.form!).getAll("answers").includes("Follow up"))}>
       <option value="" disabled>Select finding</option><option>Observed</option><option>Follow up</option><option>Not applicable</option>
      </select></label>)}
    <label>Observations<textarea name="observations" required maxLength={3000} rows={4}/></label>
    <label>Evidence reviewed and references<textarea name="evidence" required maxLength={3000} rows={3}/></label>
    <label>Corrective action and responsible person<textarea name="plan" required={required} maxLength={1800}/></label>
    <label>Action due date (UTC)<input type="date" required={required} name="due"/></label>
    <small>Include both action and due date for any follow-up. Otherwise leave both blank to complete the visit.</small>
   </>:<label>{note}<textarea name="note" required maxLength={1200}/></label>}
   <div className={s.actions}><button className={s.primary} type="submit">{command==="record"?"Finalise report":titles[command]}</button>
    <button type="button" onClick={back} className={s.link}>Discard draft</button></div>
  </fieldset>
 </form>
}

export function Visits({name,action,allocate,guidance}:{name:string;action:ReviewAction;allocate?:()=>void;guidance?:string}){
 const [data,set]=useState<Result|null>(null);
 const [id,select]=useState("");
 const [month,monthSet]=useState("");
 const [query,search]=useState("");
 const [editing,edit]=useState<Command|null>(null);
 const [message,notify]=useState("");
 const [busy,lock]=useState(false);
 const [printed,print]=useState<Entry|null>(null);
 const [now,tick]=useState(Date.now);
 const seq=useRef(0);
 const pending=useRef(false);
 const load=useCallback(async(args:Record<string,unknown>={})=>{
  if(pending.current)return;
  const token=++seq.current;
  pending.current=true;lock(true);notify("");
  try{
   const res=await action("visits",args);
   if(seq.current!==token)return;
   if(res.error){
    if(res.error.code==="PT422"){notify("This officer already has a visit at that time. Choose another hour.");return}
    if(["22023","22007","22008"].includes(res.error.code)){notify("Check the time, checklist and required fields. Corrective actions need a due date today or later.");return}
    throw Error();
   }
   set(res.data as Result);edit(null);print(null);tick(Date.now());
   if(args.id)notify("Visit history updated.");
  }catch{
   if(seq.current===token){set(null);edit(null);print(null);notify("Access or visit details may have changed. Reload before trying again.")}
  }finally{if(seq.current===token){pending.current=false;lock(false)}}
 },[action]);
 useEffect(()=>{
  void load();
  const timer=setInterval(()=>tick(Date.now()),30000);
  return ()=>{seq.current++;pending.current=false;clearInterval(timer)};
 },[load]);
 useEffect(()=>{
  if(!editing&&!printed){
   const refresh=()=>{if(!document.hidden)void load()};
   document.addEventListener("visibilitychange",refresh);
   return ()=>document.removeEventListener("visibilitychange",refresh);
  }
 },[editing,printed,load]);
 const file=data?.cases.find(f=>f.id===id);
 const current=file?.history[0];
 const choose=(key:string)=>{select(key);edit(null);print(null);notify("")};
 const cases=data?.cases.filter(f=>[f.name,f.owner,f.id.slice(0,8)].join(" ").toLowerCase().includes(query.trim().toLowerCase()))??[];
 const calendar=agenda(cases,month);
 const plans=cases.filter(f=>f.history[0]?.details.plan).sort((x,y)=>x.history[0].details.due!.localeCompare(y.history[0].details.due!));
 const row=(f:VisitCase,label:string)=><button key={f.id} className={v.row} onClick={()=>choose(f.id)}>
  <strong>{f.name} · {f.id.slice(0,8)}</strong><span>{label}</span><small>{f.owner||"Needs assignment"}</small></button>;
 if(printed&&file)return <article className={s.card+" "+v.report}>
  <div className={s.actions}><button className={s.link} onClick={()=>print(null)}>Back to history</button>
   <button className={s.primary} onClick={()=>window.print()}>Print / Save PDF</button></div>
  <h1>Home visit report</h1><p>{name} · Fictional pilot · No statutory effect</p>
  <h2>{file.name}</h2><p>File {file.id} · Visit {printed.series} · Revision {printed.revision}</p>
  <RecordBody entry={printed}/><p>Recorded by {printed.actor_name} · {when(printed.occurred)}</p>
  <small>This report reflects the visit as recorded. Subsequent actions appear in the visit history.</small>
 </article>;
 return <>
  <div className={s.title}><div><h1>Visits</h1><p>Fictional records only · Internal calendar · No invitations sent</p></div>
   {!editing&&<div className={s.actions}><button className={s.link} disabled={busy} onClick={()=>void load()}>Refresh</button>
    {allocate&&<button className={s.link} onClick={allocate}>Assign case officer</button>}</div>}</div>
  {message&&<p role="status" className={s.note}>{message}</p>}
  {!data?busy&&<p role="status">Loading visits…</p>:file?<div className={s.stack}>
   {!editing&&<button className={s.link} onClick={()=>choose("")}>← All visits</button>}
   <section className={s.card}><h2>{file.name} · {file.id.slice(0,8)}</h2>
    <p>Assigned officer · {file.owner||"Awaiting allocation"}</p>
    {current&&booked(current)&&<p>Next appointment · {when(current.starts)}</p>}
    {current?.details.plan&&<p>Open action · {current.details.plan} · Due {current.details.due} UTC</p>}
    {!file.assigned&&<small>Only the current case officer can record findings or resolve a plan.</small>}
    {!editing&&<div className={s.actions}>{options(file,now).map((c,i)=><button key={c} disabled={busy} className={i?s.link:s.primary}
      onClick={()=>{notify("");edit(c)}}>{titles[c]}</button>)}</div>}
   </section>
   {editing&&<Editor command={editing} file={file} guidance={guidance} busy={busy} back={()=>{notify("");edit(null)}}
     save={details=>void load({command:editing,id:file.id,version:current?.revision??0,details:{...details,assignment:file.assignment}})}/>}
   <section className={s.card}><h2>Visit history</h2>
    {!current&&<p>No visits recorded.</p>}
    {file.history.map(e=><details className={v.event} key={e.revision}>
     <summary>#{e.revision} · {historyLabels[e.action]} · {when(e.occurred)}</summary>
     <p>Recorded by {e.actor_name} · Visit {e.series}</p><RecordBody entry={e}/>
     {e.action==="record"&&!editing&&<button className={s.link} onClick={()=>print(e)}>View report</button>}
    </details>)}
   </section>
  </div>:<>
   <div className={s.card}><label>Find by learner, officer or file reference<input type="search" value={query} onChange={ev=>search(ev.target.value)}/></label></div>
   <dl className={a.metrics}><div><dt>Active files</dt><dd>{cases.length}</dd></div><div><dt>Booked</dt><dd>{agenda(cases,"").length}</dd></div>
    <div><dt>Open plans</dt><dd>{plans.length}</dd></div><div><dt>Overdue plans</dt><dd>{plans.filter(f=>f.history[0].details.due!<data.today).length}</dd></div></dl>
   <div className={s.columns}><div className={s.stack}>
    <section className={s.card}><h2>Visit calendar</h2><label>Month · {Intl.DateTimeFormat().resolvedOptions().timeZone}
     <input type="month" value={month} onChange={ev=>monthSet(ev.target.value)}/></label>
     <div className={s.actions}><button className={s.link} onClick={()=>monthSet(localDay(new Date().toISOString()).slice(0,7))}>This month</button>
      <button className={s.link} onClick={()=>monthSet("")}>All dates</button></div>
     {calendar.map(f=>row(f,when(f.history[0].starts)))}
     {!calendar.length&&<p>No appointments in this view.</p>}
    </section>
    <section className={s.card}><h2>Corrective actions</h2>{plans.map(f=>row(f,(f.history[0].details.due!<data.today?"Overdue · ":"Due · ")+f.history[0].details.due+" UTC"))}
     {!plans.length&&<p>No open action plans.</p>}</section></div>
    <section className={s.card}><h2>Schedule or review</h2><p>Choose an active learner. Visits follow the case officer when assignments change.</p>
     {cases.map(f=>row(f,f.history.length?historyLabels[f.history[0].action]:"No visits yet"))}
     {!cases.length&&<p>{query?"No matching files.":"Visits become available after a guardian accepts the enrolment invitation."}</p>}</section>
   </div>
  </>}
 </>;
}
