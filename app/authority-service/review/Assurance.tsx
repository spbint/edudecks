"use client";
import {RulePreview} from "./RulePreview";
import {PilotSummary} from "./PilotSummary";
import {useCallback,useEffect,useRef,useState} from "react";
import type {ReviewAction} from "../workspace";
import s from "./review.module.css";
import a from "./overview.module.css";

type Snapshot={
 pilot?:import("../reporting").PilotTotals;
 at:string;staff:number;registrars:number;uncovered:number;settings:number;
 checked:number;legacy:number;missing:number;unmatched:number;
 reviews:number;evidence:number;threads:number;attachments:number;
 expired:number;closed:number;oldest:string|null;
};
function Counts({values}:{values:Record<string,number>}){
 return <dl className={a.metrics}>{Object.entries(values).map(([label,n])=>
  <div key={label}><dt>{label}</dt><dd>{n.toLocaleString("en-AU")}</dd></div>)}</dl>;
}
export function Assurance({action,navigate}:{action:ReviewAction;navigate:(v:string)=>void}){
 const [report,set]=useState<Snapshot|null>(null);
 const [failed,fail]=useState(false);
 const request=useRef(0);
 const refresh=useCallback(async()=>{
  const token=++request.current;
  set(null);fail(false);
  if(document.hidden)return;
  try{
   const result=await action("assurance",{});
   if(token!==request.current)return;
   if(result.error||!result.data)throw Error();
   set(result.data as Snapshot);
  }catch{if(token===request.current)fail(true)}
 },[action]);
 useEffect(()=>{
  void refresh();
  document.addEventListener("visibilitychange",refresh);
  return ()=>{request.current++;document.removeEventListener("visibilitychange",refresh)};
 },[refresh]);
 const r=report;
 return <section style={{display:"grid",gap:16,minWidth:0}}>
  <div className={s.title}><h2>Assurance</h2>
   <button className={s.secondary} disabled={!failed&&!r} onClick={()=>void refresh()}>Run checks</button></div>
  {failed?<p className={s.alert} role="alert">Checks unavailable. Confirm registrar access and try again.</p>:
   !r?<p role="status">Checking this authority…</p>:<>
   <p>Snapshot taken {new Date(r.at).toLocaleString("en-AU",{timeZone:"UTC"})} UTC. Case totals exclude records on hold and cases where you have a conflict of interest.</p>
   <PilotSummary pilot={r.pilot}/>
   <RulePreview action={action}/>
   <Counts values={{"Active staff":r.staff,"Registrars":r.registrars,"Review revisions checked":r.checked,"Workflow versions":r.settings}}/>
   <article className={s.card}>
    <h3>Access and audit coverage</h3>
    {r.uncovered>0&&<p role="alert" className={s.alert}>{r.uncovered} active cases lack an active assigned staff member. Review assignments before continuing.</p>}
    {r.missing+r.unmatched>0?<p role="alert" className={s.alert}>Missing seals ({r.missing}) or unmatched audit entries ({r.unmatched}). Preserve the records and refer the discrepancy to the administrator before relying on these reviews.</p>:
     <p>{r.checked? "Every checked revision has a seal and a matching audit entry.":"No eligible review revisions to check."}</p>}
    <p>Each audit entry must match the revision, action, actor and role. This check counts seals. Evidence integrity is verified when the record is opened.</p>
    <small>Revisions predating seal tracking · {r.legacy} excluded</small>
    <button className={s.link} onClick={()=>navigate("assign")}>Review assignments</button>
   </article>
   <article className={s.card}>
    <h3>Recorded retrievals over the last 30 days</h3>
    <Counts values={{"Review history":r.reviews,"Evidence and receipts":r.evidence,"Message history":r.threads,"Message attachments":r.attachments}}/>
    <small>Counts include refreshes and requests from case views. A history request can return an empty thread. Message tracking began with version 3.9.</small>
   </article>
   <article className={s.card}>
    <h3>Retention review</h3>
    <p>{r.closed} closed cases · {r.expired} expired, unclaimed invitations</p>
    {r.oldest&&<p>Earliest closure · {r.oldest} UTC</p>}
    <p>Check the authority’s retention schedule and any preservation requirements before disposal. These checks never delete records.</p>
    <button className={s.link} onClick={()=>navigate("cases")}>Review learner cases</button>
   </article>
   <article className={s.card}>
    <h3>Before using real records</h3>
    <p>Fictional pilot only. Record approval of privacy and retention arrangements, assign an incident lead and verify recovery from a hosted backup in an isolated environment. This page cannot verify those approvals.</p>
   </article>
  </>}
 </section>
}
