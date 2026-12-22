"use client";
import {Journey,Notifications} from "./FamilyCentre";
import {FamilyPlanner} from "./FamilyPlanner";
import {routeOptions} from "../rules";
import {useEffect,useState} from "react";
import type {ReviewAction} from "../workspace";
import {ordered,progress,type Destination,type FamilyData,type Guide} from "../family";
import {status,dateLabel} from "../registration";
import {factNames} from "../rules";
import {description} from "../pathways";
import {states} from "./queue";
import s from "./review.module.css";
import c from "./family.module.css";

const questions:Record<string,string>={
 ...factNames,
 ri_home_test:"Rhode Island · Has the committee agreed to testing at home?",
 sc_withdrawal:"Scotland · Leaving a public school in this council area? Answer no for a closed school or after completing primary before starting secondary.",
 welsh_roll:"Wales · Leaving a school roll for full-time home education?",
 ni_on_roll:"Northern Ireland · Moving from a registered school place to home education?",
 nsw_prior:"Has this same applicant previously registered this child in NSW?",grade:"Which grade would you like to preview?",continuing:"Is the program continuing?",special_school:"Is the learner withdrawing from a special school placement?"};
const labels:Record<string,string>={review:"Needs confirmation",required:"Included in this example",optional:"Optional",upcoming:"Upcoming window",in_window:"Window open"};
function Guidance({guide:g}:{guide:Guide}){
 const [choice,pick]=useState("default");
 const [grade,setGrade]=useState("");
 const westVirginia=g.question==="wv_notice"&&choice==="true";
 const tennessee=g.question==="tn_route"&&choice==="1";
 const rules=g.variants[(westVirginia||tennessee)&&grade?choice+"-"+grade:choice]??g.variants.default;
 return <section className={s.card}>
  <small>Jurisdiction preview · Version {g.revision} · {g.day} · {g.zone}</small>
  <h2>{g.name} guidance</h2>
  <p>These examples do not create tasks or determine compliance. Confirm requirements with your authority.</p>
  {g.check&&<p className={c.warning}>Source checks are outstanding. Treat these examples as provisional.</p>}
  {g.question&&<label>{g.profile==="AU-TAS"?"Tasmania · Are you renewing a current program?":questions[g.question]}
   <select value={choice} onChange={e=>{pick(e.target.value);setGrade("")}}>
    <option value="default">Unknown</option>
    {g.choices.map(x=><option key={String(x)} value={String(x)}>{typeof x==="number"?(routeOptions[g.question??""]?.[x-1]??"Grade "+x):x?"Yes":"No"}</option>)}
   </select><small>This selection stays in this view and is never saved.</small>
  </label>}
  {g.question&&routeOptions[g.question]&&choice==="default"&&<p>Choose the applicable route to see its guidance. If unsure, confirm it with the authority.</p>}
  {g.profile==="AU-TAS"&&<p>The program standards belong in one plan for this child. Check any visit, information request or transition separately.</p>}
  {g.profile==="AU-QLD"&&choice==="3"&&<p>Use the confirmation from Queensland Home Education to check the end date. An ongoing application is a separate process.</p>}
  {g.profile==="AU-VIC"&&choice==="1"&&<p>Identify requested exemptions in the plan. Only an approved decision changes coverage for the specified area.</p>}
  {rules.length===0&&choice!=="default"&&<p>No family action is shown for this selection. Confirm any separate program requirements with the appropriate office.</p>}
  {tennessee&&!grade&&<p>Choose the grade to check Tennessee assessment requirements.</p>}
  {(westVirginia||tennessee)&&<label>{tennessee?"Tennessee assessment grade":"West Virginia filing grade"}<select value={grade} onChange={e=>setGrade(e.target.value)}>
   <option value="">Unknown</option>{Array.from({length:12},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
  </select></label>}
  {g.question==="grade"&&choice==="default"&&<p>{["US-CO","US-HI","US-ND"].includes(g.profile)?"Choose a grade to review assessment requirements.":g.profile==="US-OR"?"Select a grade to check the Oregon testing milestones.":g.profile==="US-PA"?"Select a grade to check portfolio testing requirements.":"Select a grade to include the corresponding hours guidance."}</p>}
  <div aria-live="polite">{rules.map((r,i)=><div key={i} className={c.line}>
   <strong>{r.label}</strong><small>{labels[r.status]??r.status} · {r.basis}</small>
   {r.routes?.length?<p>Available routes · {r.routes.join(" · ")}</p>:null}
   {r.edition&&<p><strong>Authority guidance · v{r.edition.version} · from {r.edition.from}</strong><br/>{r.edition.wording}<br/><small>{r.edition.citation}</small></p>}
   {r.missing.length>0&&!r.missing.includes("expiry")&&<p>Confirm with the authority · {r.missing.map(x=>factNames[x]??x).join(", ")}</p>}
   {r.missing.includes("expiry")&&<p>No registration expiry on file to calculate this window.</p>}
   {!r.opens&&r.due&&<p>Due by {dateLabel(r.due)}{g.day>r.due?" · Contact the authority about late arrangements.":""}</p>}
   {r.opens&&r.due&&<p>{dateLabel(r.opens)} – {dateLabel(r.due)}{g.day>r.due?" · Window passed. Ask the authority for advice.":""}</p>}
  </div>)}</div>
  {g.options.map(o=><p key={o.label}>Authority setting · {o.label} · {o.enabled?"Enabled when applicable":"Off"}</p>)}
  {!!g.projection.coverage.length&&<details>
   <summary>Learning areas if selected for a review</summary>
   <ul>{g.projection.coverage.map(x=><li key={x.area}>{x.area} · {x.status==="outside"?"Exempt":x.status==="required"?"Included":"Confirm with authority"}</li>)}</ul>
  </details>}
  <details><summary>Reference sources</summary>
   {g.sources.map((x,i)=><p key={i}>{x.url?.startsWith("https://")?<a href={x.url} target="_blank" rel="noopener noreferrer">{x.title}</a>:x.title} · {x.state}</p>)}
  </details>
 </section>;
}

type Props={action:ReviewAction;selected?:string;select:(id:string)=>void;navigate:(to:Destination,id:string)=>void};
export function FamilyDashboard({action,selected,select,navigate}:Props){
 const [data,set]=useState<FamilyData>();
 const [error,fail]=useState(false);
 const [version,refresh]=useState(0);
 useEffect(()=>{
  let epoch=0;
  async function load(){
   const key=++epoch;
   if(document.hidden){set(undefined);return}
   try{
    const result=await action("family",{});
    if(key!==epoch)return;
    const next=result.data as FamilyData;
    if(result.error||next?.role!=="guardian"||!Array.isArray(next.items))throw Error();
    set(next);fail(false);
   }catch{if(key===epoch){set(undefined);fail(true)}}
  }
  void load();
  const timer=setInterval(load,60000);
  document.addEventListener("visibilitychange",load);
  return ()=>{epoch++;clearInterval(timer);document.removeEventListener("visibilitychange",load)};
 },[action,version]);
 const roster=data?ordered(data):[];
 const current=roster.find(x=>x.item.file.id===selected)??roster[0];
 const id=current?.item.file.id;
 useEffect(()=>{if(id&&selected!==id)select(id)},[id,selected,select]);
 const header=<div className={s.title}><div><h1>Family dashboard</h1>
  <p>Protected preview · Fictional records only</p>
  {data&&<small>Checked {new Date(data.checked).toLocaleTimeString("en-AU")} · Updates every minute</small>}</div>
  <button className={s.secondary} onClick={()=>{set(undefined);fail(false);refresh(v=>v+1)}}>Refresh</button></div>;
 if(!data||!current)return <>{header}{error?<p role="alert">Could not verify access. Refresh to try again.</p>:
  <p role="status">{data?"No active learner records. Open your authority invitation with the invited email address. If you already accepted, ask the authority to confirm the connection.":"Checking family records…"}</p>}</>;
 const {item,actions}=current;
 const {file:f,guide:g,evidence:e}=item;
 const steps=progress(item);
 const done=steps.filter(x=>x.done).length;
 const go=(to:Destination)=>navigate(to,f.id);
 return <>{header}
  <Notifications data={data} navigate={navigate}/>
  <FamilyPlanner data={data} navigate={navigate}/>
  <div className={c.roster} role="group" aria-label="Select learner">
   {roster.map(({item:{file},actions:todo})=><button key={file.id} aria-pressed={file.id===f.id} onClick={()=>select(file.id)}>
    <strong>{file.name}</strong><small>{file.authority} · {file.id.slice(0,8)}</small>
    <span>{todo.length} open {todo.length===1?"action":"actions"}{todo[0]?.rank===0?" · Overdue":""}</span>
   </button>)}
  </div>
  <Journey key={f.id+":"+e.state+":"+f.version} item={item} today={data.today} navigate={navigate} action={action}/>
  <div className={c.layout} key={f.id}>
   <div className={s.stack}>
    <section className={s.card}>
     <h2>Next steps for {f.name}</h2>
     <small>{f.authority} · Record dates use UTC</small>
     {!actions.length&&<p>No outstanding family actions recorded. Check the dates and authority decisions below.</p>}
     {actions.map((task,i)=><button key={i} className={c.task} onClick={()=>go(task.to)}>
      <span><strong>{task.label}</strong>{task.date&&<small className={task.rank===0?c.late:undefined}>
       {task.to==="registrations"&&task.label.includes("renewal")?"Registration expiry":task.rank===0?"Overdue":task.rank===1?"Due today":"Due"} · {dateLabel(task.date)}</small>}</span>
      <span aria-hidden="true">→</span></button>)}
    </section>
    <section className={s.card}>
     <h2>Registration and renewal</h2><strong>{status(f,data.today)}</strong>
     {f.expiry&&<p>Expiry · {dateLabel(f.expiry)}</p>}
     {f.phase!=="open"?<p>Registration actions are paused. Check the decision history for details.</p>:<>
      {f.check_due&&<p>Registrar condition check · {dateLabel(f.check_due)}</p>}
      {f.escalated&&<p className={c.warning}>Escalated for registrar review</p>}
      {f.intervention==="respond"&&<p>Your response is awaiting review.</p>}
     </>}
     {f.pending==="renew"&&<p>Renewal submitted. Check the existing application for updates.</p>}
     <button className={s.link} onClick={()=>go("registrations")}>
      {actions.some(x=>x.to==="registrations"&&x.label==="Review renewal options")?"Review renewal options for "+f.name:"Open registration and decisions"} →
     </button>
    </section>
    <section className={s.card}>
     <h2>Evidence and messages</h2>
     <p>{e.state==="ready"?"Awaiting officer review":states[e.state]}{e.focus?" · "+e.focus:""}</p>
     <p>Check eligible Homeschool samples against the request and prepare a private portfolio.</p>
     <div className={s.actions}>
      <button className={s.primary} onClick={()=>go("mapping")}>Open portfolio, timeline and evidence map</button>
      <button className={s.link} onClick={()=>go("queue")}>Evidence record →</button>
      <button className={s.link} onClick={()=>go("messages")}>Messages →</button></div>
    </section>
   </div>
   <div className={s.stack}>
    <section className={c.progress}>
     <h2>Submission progress</h2>
     <p>{done} of {steps.length} recorded steps complete</p>
     <progress value={done} max={steps.length} aria-label="Submission progress"/>
     {steps.map(x=><div key={x.label}>{x.done?"Done":"Pending"} · {x.label}</div>)}
     <small>Tracks submissions only. Authority decisions and message replies are shown separately.</small>
    </section>
    <section className={s.card}><h2>Individual arrangements</h2>
     {!g?<p>No current jurisdiction profile is available. Your authority can confirm which rules apply.</p>:<>
      <small>Preview · {g.zone}</small>
      {!g.projection.arrangements.length&&<p>No active arrangements recorded.</p>}
      {g.projection.arrangements.map(d=><div className={c.line} key={description(d)}>
       <strong>{description(d)}</strong>
       <p>{d.review&&d.review<=g.day?"Review due":"Next review"} · {d.review&&dateLabel(d.review)}</p>
       <small>{d.until?"Covered through "+dateLabel(d.until):"Ongoing"}</small>
      </div>)}
      {!!g.pending&&<p>Awaiting decision · {g.pending}</p>}
      <button className={s.link} onClick={()=>go("pathways")}>Requests and decisions →</button>
     </>}
    </section>
    {g&&<Guidance key={g.profile+":"+g.mapping+":"+g.revision} guide={g}/>}
   </div>
  </div>
 </>;
}
