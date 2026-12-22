"use client";
import {publicationEvidence} from "./publicationEvidence";
import {briefing,coverage} from "./registrarEvidence";
import {leadFor} from "./sourceRecovery";
import {useEffect,useState} from "react";
import type {ReviewAction} from "../workspace";
import s from "./review.module.css";
import c from "./surveillance.module.css";

type Source={secondary?:{result:string}|null;jurisdiction:string;source_id:string;title:string;url:string;status:string;observed:string|null;
 last_success:string|null;outcome:string|null;stale:boolean;detail:string|null;version:number};
type Signal={run_id:number;jurisdiction:string;source_id:string;priority:string;observed:string;previous_excerpt:string|null;
 revised_excerpt:string|null;detail:string;resolution:string|null;rationale:string|null;version:number};
type Recovery={source:string;version:number;run:number;seq:number;attempts:number;successes:number;streak:number;urgent:boolean;
 remedy:string;state:string;operation:string|null;reason:string|null;recorded:string|null;expiry:string|null;alternate:string|null;
 independent:boolean;options:{source:string;run:number|null;eligible:boolean;lead:string|null}[]};
type Report={recovery:Recovery[];region:string|null;register:number;sources:Source[];signals:Signal[]};
const time=(x:string|null)=>x?new Date(x).toLocaleString("en-AU",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})+" UTC":"No check recorded";
const issue=(x:Source)=>x.stale||x.outcome==="failed"||!x.outcome;
const unchanged=(x:Source)=>!x.stale&&x.outcome==="unchanged";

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
 const [resultFilter,filterByResult]=useState("all");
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
   if(data.recovery)say("Source review saved for this authority. Original checks and family rules are unchanged.");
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
 const primary=sources.filter(x=>!x.source_id.endsWith("-P22"));
 const failed=primary.filter(issue);
 const filtered=sources.filter(x=>(filter==="all"||x.jurisdiction===filter)&&(
  resultFilter==="all"||(resultFilter==="attention"?issue(x):resultFilter==="changed"?x.outcome==="changed":unchanged(x))));

 return <div className={s.stack}>
  <section className={s.card}>
   {bar}
   <p>Daily checks in six groups · 18:17–23:17 UTC · {region??"No jurisdiction mapped"}</p>
   <div className={c.metrics}>
    <div><strong>{primary.filter(unchanged).length} / {primary.length}</strong>Original sources unchanged and current</div>
    <div><strong>{primary.filter(x=>x.outcome==="changed").length}</strong>Changed original sources</div>
    <div><strong>{failed.length}</strong>Access or freshness issues</div>
    <div><strong>{failed.filter(x=>x.secondary?.result==="matched").length}</strong>Issues with a secondary match</div>
    <div><strong>{pending.length}</strong>Local edits awaiting review</div>
   </div>
   <p>Compare public sources across jurisdictions. Only a registrar in the mapped jurisdiction can record a decision for this authority.</p>
   <div className={s.actions}><button className={s.secondary} onClick={()=>navigate("assurance")}>Source register</button>
    <button className={s.secondary} onClick={()=>navigate("workbench")}>Open evidence workbench</button>
    <button className={s.secondary} onClick={()=>navigate("changes")}>Assess impact and propose guidance</button></div>
   <p role="status">{busy?"Refreshing…":message}</p>
  </section>
  {!!pending.length&&scope&&scope.profile===region&&<section className={s.card}>
   <h2>Potential local impact</h2>
   <p>{scope.learners} active linked general files in this authority. Check individual conditions and exemptions before applying any change.</p>
   <details><summary>Family guidance to check in {region}</summary><ul>{scope.rules.map(x=><li key={x}>{x}</li>)}</ul></details>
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
  <RecoveryQueue report={report} filter={filter} busy={busy} refresh={refresh}/>
  <section className={s.card}>
   <h2>Review queue</h2>
   <p>Priority indicates a PDF replacement, a long document change or wording near a requirement or deadline. Verify the complete source before deciding whether legal obligations changed.</p>
   {!shown.length&&<p>No detected edits in this selection. Initial baselines do not count as edits.</p>}
   {shown.map(x=>{
    const source=sources.find(y=>y.source_id===x.source_id&&y.jurisdiction===x.jurisdiction);
    if(!source)return null;
    const brief=briefing(source,x);
    return <article className={c.signal} key={x.source_id+"-"+x.run_id}>
     <small>{x.jurisdiction} · {x.priority} · {time(x.observed)} · Check #{x.run_id}</small>
     <h3><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></h3>
     <p>{x.detail} · {source.status==="watch"?"Watch only":"Reference"} · v{x.version}</p>
     {brief&&<aside><strong>{brief[1]} · Independent assessment pending at capture</strong><p>{brief[2]}</p><p>{brief[3]}</p></aside>}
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
   <label>Check result<select value={resultFilter} onChange={e=>filterByResult(e.target.value)}>
    <option value="all">All editions</option><option value="attention">Failed, pending or stale</option>
    <option value="changed">Publisher changed</option><option value="unchanged">Current and unchanged</option>
   </select></label>
   <p role="status">{filtered.length} editions shown · Includes supplemental sources. A changed source can also be stale. Secondary matches leave the original result intact.</p>
   {filtered.map(x=><p key={x.source_id}>
    <strong>{x.jurisdiction} · </strong><a href={x.url} target="_blank" rel="noreferrer">{x.title}</a>
    <br/><small>{x.status==="watch"?"Watch only":"Reference"} · {x.outcome??"Pending"}{x.stale?" · Stale":""} · {x.detail} · {time(x.observed)}</small>
   </p>)}
  </section>
 </div>;
}

function RecoveryQueue({report,filter,busy,refresh}:{report:Report;filter:string;busy:boolean;refresh:(data:Record<string,unknown>)=>Promise<void>}){
 const [mode,choose]=useState("Issues");
 const index=new Map(report.sources.map(x=>[x.source_id,x]));
 const rows=(report.recovery??[]).filter(r=>{
  const x=index.get(r.source);
  if(!x||filter!=="all"&&x.jurisdiction!==filter)return false;
  if(mode==="Urgent")return r.urgent;
  if(mode==="Fallbacks")return !!r.alternate;
  if(mode==="All checks")return true;
  return issue(x);
 }).sort((a,b)=>Number(b.urgent)-Number(a.urgent)||b.streak-a.streak);
 return <section className={s.card}>
  <h2>Source recovery · {filter==="all"?"All jurisdictions":filter}</h2>
  <p>Urgent items include missing publications, overdue checks, escalations and three consecutive failures.
   Transient failures get one scheduled follow-up six hours after the daily sweep. A manual check or fallback lasts up to 30 days.</p>
  <div className={c.grid}>{["Issues","Urgent","Fallbacks","All checks"].map(m=>
   <button key={m} aria-pressed={m===mode} onClick={()=>choose(m)}>{m}</button>)}</div>
  <p>{rows.length} sources · Reliability covers the last 10 attempts at most, including retries.</p>
  {rows.map(r=>{
   const x=index.get(r.source)!;
   const options=r.options.filter(o=>o.eligible);
   const review=r.state==="Awaiting second reviewer";
   return <details className={c.signal} key={[r.source,r.version,r.seq,r.run].join("-")}>
    <summary>{r.urgent?"Urgent · ":""}{r.source} · {r.remedy} · {r.state} · {r.successes}/{r.attempts} successful</summary>
    <h3><a href={x.url} target="_blank" rel="noreferrer">{x.title}</a></h3>
    <p>{x.detail??"No result"} · {r.streak} consecutive failures in window · Last success · {time(x.last_success)}</p>
    {r.operation&&<p>Last action · {r.operation} {r.alternate} · {time(r.recorded)}<br/>{r.reason}
     {r.expiry&&<><br/>Review by {time(r.expiry)}</>}</p>}
    {issue(x)&&<RecoveryLead source={x}/>}
    {issue(x)&&<>
     <p>Check the exact provision and effective date. Related publications may cover only part of the requirement. A second registrar must confirm a proposed fallback.</p>
     {!r.options.length&&<p>No other registered reference. Check directly with the publisher.</p>}
     {r.options.map(o=><p key={o.source}>
      <a href={index.get(o.source)?.url} target="_blank" rel="noreferrer">{o.source} · {index.get(o.source)?.title}</a>
      {o.lead&&" · "+o.lead} · {o.eligible?"Available for comparison":"Access or change review needed"}
      {coverage(x,index.get(o.source))&&<><br/>{coverage(x,index.get(o.source))}</>}</p>)}
     {x.jurisdiction===report.region?<form onSubmit={e=>{
      e.preventDefault();
      const recovery=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null)?.value;
      if(!recovery)return;
      const form=new FormData(e.currentTarget);
      const alt=options.find(o=>o.source===(recovery==="verify"?r.alternate:form.get("alternate")));
      void refresh({recovery,register:report.register,source:r.source,version:r.version,seq:r.seq,run:r.run,
       reason:form.get("reason"),alternate:alt?.source,checked:alt?.run});
     }}>
      <label>Publication, section, date checked and limits of coverage
       <textarea required minLength={12} maxLength={800} name="reason" placeholder="Exclude personal information"/></label>
      {!!options.length&&!review&&<label>Proposed fallback <select name="alternate">
       {options.map(o=><option key={o.source}>{o.source}</option>)}</select></label>}
      {review&&!r.independent&&<p>Another registrar must verify this proposal.</p>}
      <div className={s.actions}>
       {!!options.length&&!review&&<button disabled={busy} className={s.primary} value="nominate">Propose fallback</button>}
       {review&&r.independent&&<button disabled={busy} className={s.primary} value="verify">Verify {r.alternate}</button>}
       <button disabled={busy} className={s.secondary} value="manual">Record manual check of original</button>
       <button disabled={busy} className={s.secondary} value="escalate">Escalate in queue</button>
       {!!r.seq&&<button disabled={busy} className={s.secondary} value="withdraw">Withdraw decision</button>}
      </div>
      <small>Each action replaces the current decision and preserves the audit history. Escalation stays in this queue.</small>
     </form>:<p>Comparison only · A registrar mapped to {x.jurisdiction} can record decisions.</p>}
    </>}
   </details>;
  })}
 </section>;
}

function RecoveryLead({source}:{source:Source}){
 const lead=leadFor(source);
 const evidence=publicationEvidence(source);
 if(!lead)return null;
 const [,,,kind,url,note]=lead;
 return <aside><strong>22 December 2026 · {kind}</strong>
  {evidence&&<details>
   <summary>Supplemental check · Document markers found</summary>
   <p>{time(evidence.checked)} · {evidence.bytes.toLocaleString("en-AU")} bytes · {evidence.markers.join(" · ")}</p>
   {source.source_id==="US-WI-STATUTE-KB"&&<p>Hold for date review. The retrieved page carries a 1 January 2027 publication date, after the observation.</p>}
   <p style={{overflowWrap:"anywhere"}}>File SHA-256 · {evidence.raw}<br/>Text SHA-256 · {evidence.normalised}</p>
   <a href={"https://github.com/spbint/edudecks/actions/runs/"+evidence.run} target="_blank" rel="noreferrer">Inspect check log ↗</a>
   <p>Compare the complete publication and its effective date. This separate retrieval cannot resolve a failed scheduled check.</p>
  </details>}
  <p>{note}</p>
  {url!==source.url&&<a href={url} target="_blank" rel="noreferrer">Compare supporting publication ↗</a>}
  <p>This research lead does not close the monitoring failure or count as a registrar decision.</p>
 </aside>;
}
