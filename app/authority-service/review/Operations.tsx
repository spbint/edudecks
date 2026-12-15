"use client";
import { useEffect,useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import {Audit} from "./Audit";
import {Registrar} from "./Pairing";
import { states,type State } from "./queue";
import s from "./review.module.css";

type Template={id:string;focus:string;prompt:string;jurisdiction:string};
type Plan={id:string;focus:string;prompt:string;opens:string;due:string;assigned:boolean};
type Settings={templates:Template[];plans:Plan[];mail:{kind:string;revision:number;status:string}[]};
export function Planning({id,apply}:{id:string;apply?:(template:Template)=>void}){
 const [data,set]=useState<Settings|null>(null);
 const [busy,lock]=useState(false);
 const [note,say]=useState("");
 const [focus,F]=useState("Literacy"),[prompt,P]=useState(""),[region,R]=useState("");
 const [mode,M]=useState("term"),[start,S]=useState(""),[terms,T]=useState(""),[days,D]=useState(21),[years,Y]=useState(2);
 async function run(command="read",values:Record<string,unknown>={}){
   lock(true);say("");
   try{
    const result=await supabase.rpc("authority_review_planning",{p_enrolment_id:id,p_command:command,p_data:values});
    if(result.error)throw Error();
    set(result.data);
    if(command!=="read")say(command==="cancel"?"Scheduled request cancelled.":command==="template"?"Template saved for your authority.":"Future review dates saved.");
   }catch{set(null);say("Could not confirm this action. Check access and dates, then reload the plans.")}
   finally{lock(false)}
 }
 if(!data)return <section className={s.card}><button disabled={busy} className={s.secondary} onClick={()=>void run()}>Review plans and email status</button><p role="status">{note}</p></section>;
 return <section className={s.card}><h2>Review plans</h2>
 {data.plans.map(p=><article key={p.id} className={s.sample}><strong>{p.focus}</strong><p>{p.opens} → {p.due} UTC</p><p>{p.prompt}</p>
 {(!p.assigned||p.due<=new Date().toISOString().slice(0,10))&&<p>Needs rescheduling</p>}
 <button disabled={busy} className={s.link} onClick={()=>{if(window.confirm("Cancel this scheduled request?"))void run("cancel",{id:p.id})}}>Cancel scheduled request</button></article>)}
 <details><summary>Jurisdictions and future requests</summary>
 <p>Templates are shared within this authority. Use approved wording and omit personal details. The officer remains responsible for each decision.</p>
 <fieldset disabled={busy}>
 <label>Choose a template<select defaultValue="" onChange={e=>{const t=data.templates.find(t=>t.id===e.target.value);if(t){F(t.focus);P(t.prompt);R(t.jurisdiction)}}}>
 <option value="">Custom request</option>{data.templates.map(t=><option key={t.id} value={t.id}>{t.jurisdiction} · {t.focus}</option>)}</select></label>
 <label>Jurisdiction or policy version<input maxLength={100} value={region} onChange={e=>R(e.target.value)}/></label>
 <label>Learning area<input maxLength={80} value={focus} onChange={e=>F(e.target.value)}/></label>
 <label>Evidence requirements<textarea rows={5} maxLength={800} value={prompt} onChange={e=>P(e.target.value)}/></label>
 <button className={s.secondary} disabled={!region.trim()||!focus.trim()||!prompt.trim()} onClick={()=>void run("template",{jurisdiction:region,focus,prompt})}>Save shared template</button>
 {apply&&<button className={s.link} onClick={()=>apply({id:"",focus,prompt,jurisdiction:region})}>Use in current request</button>}
 <form onSubmit={e=>{
   e.preventDefault();
   const dates=mode==="term"?terms.trim().split(/[,\s]+/):Array.from({length:years},(_,i)=>String(Number(start.slice(0,4))+i)+start.slice(4));
   if(!dates.length||dates.length>12||dates.some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d||d<=new Date().toISOString().slice(0,10))){say("Enter valid future dates. Avoid 29 February for annual plans.");return}
   if(window.confirm("Authorise automatic requests on these UTC dates? "+dates.join(", ")))void run("schedule",{dates,days,focus,prompt});
 }}>
 <label>Frequency<select value={mode} onChange={e=>M(e.target.value)}><option value="term">School terms</option><option value="year">Annual</option></select></label>
 {mode==="term"?<label>Opening dates, one per term (UTC)<textarea value={terms} required placeholder="2027-02-01, 2027-05-03" onChange={e=>T(e.target.value)}/></label>:<>
 <label>First opening date<input type="date" required value={start} onChange={e=>S(e.target.value)}/></label>
 <label>Years<input required min="1" max="10" type="number" value={years} onChange={e=>Y(Number(e.target.value))}/></label></>}
 <label>Days to respond<input type="number" min="1" max="365" required value={days} onChange={e=>D(Number(e.target.value))}/></label>
 <p>The daily check opens a request when the previous review is complete. Missed windows and officer changes require rescheduling.</p>
 <button className={s.primary} disabled={!focus.trim()||!prompt.trim()}>Schedule reviews</button>
 </form></fieldset></details>
 <p role="status">{note}</p>
 <details><summary>Email status</summary><p>Provider acceptance does not confirm inbox delivery.</p>
 {data.mail.length===0&&<p>No notification history for this file.</p>}
 {data.mail.map(m=><p key={m.revision+m.kind}>Revision {m.revision} · {m.kind} · {m.status}</p>)}
 <button className={s.link} disabled={busy} onClick={()=>void run()}>Refresh</button></details></section>
}

type Roster={staff:{id:string;name:string;eligible:boolean}[];cases:{id:string;name:string;version:number;officer:string;state:State}[]};
function Allocation({org}:{org:string}){
 const [data,set]=useState<Roster|null>(null),[note,say]=useState("");
 async function load(){
   set(null);
   const result=await supabase.rpc("authority_review_roster",{p_authority_id:org});
   if(result.error){say("Access unavailable. Refresh the dashboard.");return}
   set(result.data);
 }
 if(!data)return <><button className={s.link} onClick={()=>void load()}>View officer workloads</button><p>{note}</p></>;
 return <><p role="status">{note}</p>
 {data.staff.map(person=>{
   const rows=data.cases.filter(c=>c.officer===person.id);
   return <p key={person.id}><strong>{person.name}</strong> · {rows.length} assigned · {rows.filter(c=>c.state==="ready").length} ready</p>
 })}
 {data.cases.map(c=><form className={s.sample} key={c.id} onSubmit={async e=>{
   e.preventDefault();
   const next=new FormData(e.currentTarget).get("next");
   if(!window.confirm("Reassign this learner? Review future schedules after reassignment."))return;
   set(null);
   const result=await supabase.rpc("authority_reassign_enrolment",{p_enrolment_id:c.id,p_new_officer_id:next,p_expected_revision:c.version});
   say(result.error?"Assignment unavailable. Check eligibility and refresh.":"Assignment saved.");await load()
 }}>
 <strong>{c.name} · {states[c.state]}</strong><p>{data.staff.find(p=>p.id===c.officer)?.name??"Inactive officer"}</p>
 <Audit id={c.id} name={c.name}/>
 <label>New officer<select name="next" required defaultValue=""><option value="">Choose an eligible officer</option>
 {data.staff.filter(p=>p.id!==c.officer&&p.eligible).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <button className={s.secondary}>Reassign</button></form>)}</>
}
export function Management(){
 const [orgs,set]=useState<{id:string;name:string;is_registrar:boolean}[]>([]);
 useEffect(()=>{let current=true;void supabase.rpc("authority_my_workspaces").then(({data,error})=>{if(current&&!error)set(data?.authorities??[])});return()=>{current=false}},[]);
 return <>{orgs.filter(o=>o.is_registrar).map(o=><section key={o.id} className={s.card}><h2>{o.name} · Workloads</h2><Allocation org={o.id}/><Registrar org={o.id}/></section>)}</>
}
