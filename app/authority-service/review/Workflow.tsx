"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {ReviewAction} from "../workspace";
import {FileView} from "./CaseDesk";
import s from "./review.module.css";
import a from "./overview.module.css";

const titles={
 cycle:"Plan evidence review",planned:"Check scheduled request",evidence:"Awaiting evidence",
 assess:"Assess family submission",clarify:"Check for clarification",visit:"Check visit booking",
 follow:"Review visit action plan",intervention:"Awaiting intervention response",response:"Review intervention response",
 condition:"Verify registration conditions",suspended:"Review suspended registration",
 prepare:"Prepare for renewal",apply:"Review application",renew:"Review renewal"
};
const fields={months:"Months between reviews",days:"Days for suggested responses and checks",grace:"Days overdue before escalation",lead:"Days before expiry to prepare"};
type Rules=Record<keyof typeof fields,number>;
type Task={kind:keyof typeof titles;mine:boolean;id:string;name:string;due:string|null;target:string|null;
 escalated:boolean;checks:null|{conditional:boolean;intervention:boolean;plan:boolean;reviewed:boolean}};
type Board={today:string;registrar:boolean;revision:number;settings:Rules;tasks:Task[]};
const date=(iso:string)=>new Date(iso).toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const decision=(t:Task)=>t.kind==="apply"||t.kind==="renew";
function timing(t:Task,today:string){
 if(!t.due)return "Ready for review";
 const label=decision(t)||t.kind==="prepare"?"Registration expiry":t.kind==="visit"?"Appointment":
 t.kind==="planned"?"Scheduled opening":["cycle","assess","clarify"].includes(t.kind)?"Suggested check":"Due";
 const n=(Date.parse(t.due)-Date.parse(today))/86400000;
 return label+" · "+date(t.due)+(n===0?" · Today":n<0?" · "+(-n)+" day"+(n===-1?"":"s")+" past":"");
}
export function Workflow({action,navigate,review}:{action:ReviewAction;navigate:(v:string)=>void;review:(id:string)=>void}){
 const [board,set]=useState<Board|null>(null);
 const [filter,choose]=useState("All tasks");
 const [id,select]=useState("");
 const [editing,edit]=useState(false);
 const [busy,lock]=useState(false);
 const [note,notify]=useState("");
 const epoch=useRef(0);
 const load=useCallback(async(args:Record<string,unknown>={})=>{
   const token=++epoch.current;
   lock(true);notify("");
   try{
    const result=await action("workflow",args);
    if(token!==epoch.current)return;
    if(result.error){
      if(result.error.code==="PT409"){notify("Settings have changed. Refresh to review the latest version before editing.");return}
      throw Error();
    }
    set(result.data as Board);edit(false);
    if(args.settings)notify("Workflow settings saved.");
   }catch{if(token===epoch.current){set(null);edit(false);notify("Workflow unavailable. Refresh to check access and settings.")}}
   finally{if(token===epoch.current)lock(false)}
 },[action]);
 useEffect(()=>{void load();return ()=>{epoch.current++}},[load]);
 useEffect(()=>{
   if(editing||id||busy)return;
   const refresh=()=>{if(!document.hidden)void load()};
   const timer=setInterval(refresh,60000);
   document.addEventListener("visibilitychange",refresh);
   return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[editing,id,busy,load]);
 if(id)return <FileView id={id} action={action} label="Workflow" back={()=>{select("");set(null);void load()}}/>;
 const tasks=board?.tasks??[];
 const groups:Record<string,Task[]>={
  "All tasks":tasks,"My cases":tasks.filter(t=>t.mine),
  "Due or ready":tasks.filter(t=>!t.due||t.due<=(board?.today??"")||decision(t)||t.kind==="prepare"),
  "Escalations":tasks.filter(t=>t.escalated),
  "Renewals":tasks.filter(t=>["prepare","renew"].includes(t.kind)),
  "Registration exceptions":tasks.filter(t=>["condition","suspended","intervention","response"].includes(t.kind)),
  ...(board?.registrar?{"Decisions":tasks.filter(decision)}:{})
 };
 const rules=board?.settings;
 return <section>
  <div className={s.title}><h2>Workflow</h2><button className={s.secondary} disabled={busy} onClick={()=>void load()}>Refresh</button></div>
  {note&&<p role="status" className={s.note}>{note}</p>}
  {!board&&busy&&<p role="status">Checking work…</p>}
  {board&&rules&&<>
   <div className={s.card}>
    <h3>{board.revision?"Workflow settings · v"+board.revision:"Suggested settings"}</h3>
    <p>Review every {rules.months} months after completion · Allow {rules.days} days for responses and checks · Start renewal preparation {rules.lead} days before expiry.</p>
    <p>Tasks {rules.grace} or more days past their date appear in the registrar’s escalation queue. Staff make all decisions. Suggestions never send messages or change existing deadlines.</p>
    {board.registrar&&(editing?<form onSubmit={e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      const settings=Object.fromEntries(Object.keys(fields).map(k=>[k,Number(data.get(k))]));
      void load({expected:board.revision,settings});
    }}>
     {(Object.keys(fields) as (keyof Rules)[]).map(k=><label key={k}>{fields[k]}
      <input type="number" name={k} required min={1} max={k==="months"?36:365} defaultValue={rules[k]}/></label>)}
     <p>Saving replaces the suggested settings for everyone in this authority. Future framework changes will no longer change these intervals.</p>
     <div className={s.actions}><button disabled={busy} className={s.primary}>Save for this authority</button>
     <button disabled={busy} className={s.link} type="button" onClick={()=>edit(false)}>Cancel</button></div>
    </form>:<button className={s.link} disabled={busy} onClick={()=>edit(true)}>Edit settings</button>)}
   </div>
   <p style={{marginBlock:16}}>{date(board.today)} UTC · Active cases only · Updates every minute while viewing</p>
   <div className={a.tabs}>{Object.entries(groups).map(([key,list])=><button key={key} aria-pressed={filter===key} onClick={()=>choose(key)}>{key} ({list.length})</button>)}</div>
   {!groups[filter]?.length&&<div className={s.card}><h3>No tasks here</h3><p>{tasks.length?"Choose another filter to see other work.":"Work appears when an eligible case becomes active. Unclaimed invitations stay in Learner cases."}</p></div>}
   {groups[filter]?.map((t,i)=>{
    const visit=t.kind==="visit"||t.kind==="follow";
    const evidence=["cycle","planned","assess","clarify","evidence"].includes(t.kind);
    const c=t.checks;
    return <article key={t.id+t.kind+i} className={s.card} style={{marginBottom:12,overflowWrap:"anywhere"}}>
     <small>{t.mine?"Assigned to you":"Registrar oversight"} · {t.id.slice(0,8)}</small>
     <h3>{t.name} · {titles[t.kind]}</h3>
     <p>{t.escalated&&<strong>Escalated · </strong>}{timing(t,board.today)}</p>
     {t.target&&<p>{t.kind==="cycle"?"Suggested deadline if opened on the proposed date or today, whichever is later":"Scheduled evidence deadline"} · {date(t.target)}</p>}
     {c&&<p>{c.conditional?"Check registration conditions":"Check current registration"} · {c.reviewed?"Review outcome recorded":"Check outstanding evidence"} · {c.plan?"Visit action open":"No open visit plan"} · {c.intervention?"Intervention open":"No open intervention"}</p>}
     <div className={s.actions}>
      {evidence?t.mine?<button className={s.primary} onClick={()=>review(t.id)}>Open review</button>:
       <button className={s.secondary} onClick={()=>navigate("assign")}>Check assignment</button>:
       <button className={s.primary} onClick={()=>navigate(visit?"visits":"registrations")}>{visit?"Open visits":"Open registrations"}</button>}
      {t.mine&&<button className={s.link} onClick={()=>select(t.id)}>View case</button>}
     </div>
    </article>
   })}
  </>}
 </section>
}
