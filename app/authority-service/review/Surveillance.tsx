"use client";
import {useEffect,useState} from "react";
import type {ReviewAction} from "../workspace";
import s from "./review.module.css";
import c from "./surveillance.module.css";

type Source={jurisdiction:string;source_id:string;title:string;url:string;status:string;observed:string|null;
 last_success:string|null;outcome:string|null;stale:boolean;detail:string|null;version:number};
type Signal={run_id:number;jurisdiction:string;source_id:string;priority:string;observed:string;previous_excerpt:string|null;
 revised_excerpt:string|null;detail:string;resolution:string|null;rationale:string|null;version:number};
type Report={region:string|null;register:number;sources:Source[];signals:Signal[]};
const time=(x:string|null)=>x?new Date(x).toLocaleString("en-AU",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})+" UTC":"No check recorded";
const issue=(x:Source)=>x.stale||x.outcome==="failed";

export function WatchNotice({action,open}:{action:ReviewAction;open:()=>void}){
 const [summary,show]=useState("");
 useEffect(()=>{
  let live=true;
  action("surveillance",{}).then(result=>{
   if(!live||result.error||!result.data)return;
   const d=result.data as Report;
   const pending=d.signals.filter(x=>!x.resolution&&x.jurisdiction===d.region).length;
   const failures=d.sources.filter(x=>(!d.region||x.jurisdiction===d.region)&&issue(x)).length;
   if(pending||failures)show(pending+" local edits awaiting review · "+failures+" source checks needing attention");
  }).catch(()=>{});
  return ()=>{live=false};
 },[action]);
 return summary?<aside className={s.card}><div className={s.title}><strong>{summary}</strong>
  <button className={s.secondary} onClick={open}>Open regulatory watch</button></div></aside>:null;
}

export function Surveillance({action,navigate}:{action:ReviewAction;navigate:(view:string)=>void}){
 const [report,set]=useState<Report>(),[busy,wait]=useState(true),[message,say]=useState("");
 const [scope,impact]=useState<{profile:string;learners:number;rules:string[]}|null>(null);
 const [filter,select]=useState("all");
 useEffect(()=>{
  let live=true;
  action("surveillance",{}).then(r=>{if(live&&!r.error)set(r.data as Report)})
   .catch(()=>{}).finally(()=>{if(live)wait(false)});
  return ()=>{live=false};
 },[action]);
 async function refresh(data:Record<string,unknown>={}){
  wait(true);say("");
  try{
   const r=await action("surveillance",{data});
   if(r.error){say("Could not update this register. Refresh and check your access and the latest review.");return}
   set(r.data as Report);
   if(data.decision)say(data.decision==="escalate"?"Escalation recorded. Check the source in Assurance before proposing guidance.":"Review recorded for this authority.");
  }catch{say("Connection interrupted. Refresh to confirm the latest status.")}
  finally{wait(false)}
 }
 useEffect(()=>{
  let live=true;
  if(report?.region&&report.signals.some(x=>x.jurisdiction===report.region&&!x.resolution)){
   action("changes",{}).then(r=>{
    const d=r.data as {mapped:boolean;profile:string;learners:unknown[];rules:{label:string}[]}|null;
    if(live&&d?.mapped)impact({profile:d.profile,learners:d.learners.length,rules:d.rules.map(x=>x.label)});
   }).catch(()=>{});
  }
  return ()=>{live=false};
 },[action,report]);
 const bar=<div className={s.title}><h2>Regulatory watch</h2>
  <button disabled={busy} className={s.secondary} onClick={()=>refresh()}>Refresh results</button></div>;
 if(!report)return <section className={s.card}>{bar}<p role="status">{busy?"Loading sources…":"Register unavailable."}</p></section>;
 const {sources,signals,region,register}=report;
 const regions=[...new Set(sources.map(x=>x.jurisdiction))];
 const pending=signals.filter(x=>!x.resolution&&x.jurisdiction===region);
 const shown=signals.filter(x=>filter==="all"||x.jurisdiction===filter).sort((a,b)=>
  Number(!!a.resolution)-Number(!!b.resolution)||Number(b.jurisdiction===region)-Number(a.jurisdiction===region)||
  Number(b.priority==="Priority review")-Number(a.priority==="Priority review"));
 const failed=sources.filter(issue);
 return <div className={s.stack}>
  <section className={s.card}>
   {bar}
   <p>Daily checks in six groups · 18:17–23:17 UTC · {region??"No jurisdiction mapped"}</p>
   <div className={c.metrics}>
    <div><strong>{sources.length-failed.length} / {sources.length}</strong>Current checks</div>
    <div><strong>{failed.length}</strong>Access or freshness issues</div>
    <div><strong>{pending.length}</strong>Local edits awaiting review</div>
   </div>
   <p>Compare public sources across jurisdictions. Only a registrar in the mapped jurisdiction can record a decision for this authority.</p>
   <div className={s.actions}><button className={s.secondary} onClick={()=>navigate("assurance")}>Source register</button>
    <button className={s.secondary} onClick={()=>navigate("changes")}>Assess impact and propose guidance</button></div>
   <p role="status">{busy?"Refreshing…":message}</p>
  </section>
  {!!pending.length&&scope&&scope.profile===region&&<section className={s.card}>
   <h2>Potential local impact</h2>
   <p>{scope.learners} active linked general files in this authority. Check individual conditions and exemptions before applying any change.</p>
   <details><summary>Family guidance to check in {region}</summary><ul>{scope.rules.map(x=><li key={x}>{x}</li>)}</ul></details>
  </section>}
  {!!failed.length&&<section className={s.card}>
   <h2>Manual checks needed</h2>
   <p>A failed check or a gap of over 30 hours needs attention. The last successful baseline is retained.</p>
   <details><summary>Show affected sources</summary>{failed.map(x=><p key={x.source_id}><strong>{x.jurisdiction} · </strong>
    <a href={x.url} target="_blank" rel="noreferrer">{x.title}</a> · {x.outcome==="failed"?x.detail:"Stale or missing check"}
    <br/><small>Last success · {time(x.last_success)}</small></p>)}</details>
  </section>}
  <section className={s.card}>
   <h2>Jurisdiction comparison</h2>
   <p>Recent edits cover 30 days. Unresolved local edits remain in the queue. Select a jurisdiction to filter the results below.</p>
   <div className={c.grid}>
    {["all",...regions].map(code=>{
     const group=sources.filter(x=>code==="all"||x.jurisdiction===code);
     const count=signals.filter(x=>code==="all"||x.jurisdiction===code).length;
     return <button key={code} aria-pressed={filter===code} onClick={()=>select(code)}>
      <strong>{code==="all"?"All sources":code}{code===region?" · Local":""}</strong>
      {group.length} sources · {group.filter(issue).length} issues · {count} edits
     </button>;
    })}
   </div>
  </section>
  <section className={s.card}>
   <h2>Review queue</h2>
   <p>Priority indicates a PDF replacement, a long document change or wording near a requirement or deadline. Verify the complete source before deciding whether legal obligations changed.</p>
   {!shown.length&&<p>No detected edits in this selection. Initial baselines do not count as edits.</p>}
   {shown.map(x=>{
    const source=sources.find(y=>y.source_id===x.source_id&&y.jurisdiction===x.jurisdiction);
    if(!source)return null;
    return <article className={c.signal} key={x.source_id+"-"+x.run_id}>
     <small>{x.jurisdiction} · {x.priority} · {time(x.observed)} · Check #{x.run_id}</small>
     <h3><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></h3>
     <p>{x.detail} · {source.status==="watch"?"Watch only":"Reference"} · v{x.version}</p>
     {x.previous_excerpt&&<div className={c.diff}>
      <div><strong>Previous</strong><p>{x.previous_excerpt}</p></div>
      <div><strong>Revised</strong><p>{x.revised_excerpt}</p></div>
     </div>}
     {x.resolution?<p>{x.resolution==="escalate"?"Escalated":"No action"} · {x.rationale}</p>:
      x.jurisdiction!==region?<p>Other jurisdiction · For comparison only</p>:
      <form onSubmit={e=>{
       e.preventDefault();const decision=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null)?.value;
       if(decision)void refresh({decision,source:x.source_id,run:x.run_id,register,reason:new FormData(e.currentTarget).get("reason")});
      }}>
       <label>Assessment and possible impact<textarea name="reason" required minLength={8} maxLength={800} placeholder="Record your assessment without personal details"/></label>
       <div className={s.actions}>
        <button disabled={busy} value="escalate" className={s.primary}>Escalate for review</button>
        <button disabled={busy} value="dismiss" className={s.secondary}>Record no action</button>
       </div>
      </form>}
    </article>;
   })}
  </section>
  <section className={s.card}>
   <h2>Source checks</h2>
   {sources.filter(x=>filter==="all"||x.jurisdiction===filter).map(x=><p key={x.source_id}>
    <strong>{x.jurisdiction} · </strong><a href={x.url} target="_blank" rel="noreferrer">{x.title}</a>
    <br/><small>{x.status==="watch"?"Watch only":"Reference"} · {x.outcome??"Pending"} · {x.detail} · {time(x.observed)}</small>
   </p>)}
  </section>
 </div>;
}
