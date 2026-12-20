"use client";
import {useEffect,useState,type ReactNode} from "react";
import {advice,analyse,compare,cycles,type Analysis,type Context} from "../assessment";
import {rank,periodIssue,fingerprint} from "../evidenceMap";
import {description} from "../pathways";
import {sentGuidance} from "../framework";
import type {ReviewAction} from "../workspace";
import type {Detail} from "./ReviewDesk";
import {requirements} from "./Requirements";
import s from "./review.module.css";
import c from "./assessment.module.css";

const tools={rank,periodIssue,fingerprint};
type Props={detail:Detail;action:ReviewAction;children:(token:unknown,questions:string[],references:string[])=>ReactNode};
function Comparison({current,history}:{current:Analysis;history:Analysis[]}){
 const [index,select]=useState(history.length-1);
 const previous=history[index];
 const diff=compare(current,previous);
 return <section className={s.card}>
  <h2>Compare review cycles</h2>
  <label>Previous request<select value={index} onChange={e=>select(Number(e.target.value))}>
   {history.map((a,i)=><option value={i} key={a.request.version}>{a.request.at.slice(0,10)} · {a.focus} · R{a.request.version}</option>)}
  </select></label>
  <p>{diff.sameFocus?"Same focus. Compare the level of independence, strategy and support in each example.":"The focus changed. These samples may measure different skills."}</p>
  <div className={c.compare}>
   {[previous,current].map((a,i)=>{
    const x=i?diff.after:diff.before;
    return <article key={a.request.version}>
     <small>{i?"Current":"Previous"} · {a.request.at.slice(0,10)}</small>
     <h3>{a.focus}</h3><p>{a.eligible.length} distinct examples · {a.attachments} files</p>
     {x?<><strong>{x.sample.title}</strong><small>{x.ref} · {x.sample.observed_on}</small><p>{x.sample.body}</p></>:<p>No eligible text example.</p>}
     {a.outcome&&<><strong>{a.outcome.finding==="sufficient"?"Evidence sufficient":"Discuss at next visit"}</strong><p>{a.outcome.reason}</p></>}
    </article>;
   })}
  </div>
  <small>Shows the latest focus match or the latest eligible example in each cycle. Counts describe documentation, not attainment.</small>
  {!!diff.shared.length&&<p>Terms found in both · {diff.shared.join(", ")}</p>}
  {!!diff.added.length&&<p>New area matches · {diff.added.join(", ")}</p>}
 </section>;
}

export function OfficerAssessment({detail,action,children}:Props){
 const {record:r,receipts}=detail;
 const [context,set]=useState<Context>();
 const [failed,fail]=useState(false);
 const [refresh,reload]=useState(0);
 useEffect(()=>{
  let epoch=0;
  async function read(){
   const key=++epoch;
   set(undefined);fail(false);
   if(document.hidden)return;
   try{
    const res=await action("assessment",{p_enrolment_id:r.id,p_version:r.version});
    if(key!==epoch)return;
    const value=res.data as Context;
    if(res.error||!value?.token||!value.today)throw Error();
    set(value);
   }catch{if(key===epoch)fail(true)}
  }
  void read();
  document.addEventListener("visibilitychange",read);
  return ()=>{epoch++;document.removeEventListener("visibilitychange",read)};
 },[action,r.id,r.version,refresh]);
 if(!context)return failed?<p role="alert" className={s.alert}>Assessment context unavailable. Check access and the latest revision. <button className={s.link} onClick={()=>reload(n=>n+1)}>Retry</button></p>:<p role="status">Checking assessment context…</p>;
 const files:Record<number,number>={};
 for(const e of r.events)files[e.version]=receipts[e.version]?.files.length??0;
 const history=cycles(r.events,e=>requirements({...r,events:[e]})).map(x=>analyse(x,files,context.today,tools));
 const current=history.pop();
 if(!current)return null;
 const {flags,groups,questions}=advice(current,context,tools);
 const outstanding=current.checks.filter(x=>!x.met);
 const criteria=sentGuidance(current.request.data.prompt??"")?.criteria;
 const summary=!current.responses?"Awaiting evidence":!current.check?"Written criteria need review":
   outstanding.length?"Check missing items":current.manual?"Checklist present · Inspect flagged material":"Checklist items present";
 return <>
  <section className={s.card}>
   <h2>Officer assessment · {current.focus}</h2>
   <p className={s.note}><strong>{summary}</strong><br/>Only the officer decides sufficiency. Matches are based on submitted text, dates and labels.</p>
   {criteria&&<p>Original assessment criteria · {criteria}</p>}
   <div className={c.metrics}>{[[current.eligible.length,"Distinct examples"],[current.focused.length,"Focus matches"],[current.attachments,"Files to inspect"]].map(([n,label])=>
    <div key={label}><strong>{n}</strong><small>{label}</small></div>)}</div>
   {current.check?.start&&<p>Requested period · {current.check.start} – {current.check.end}</p>}
   {current.checks.map(x=><p key={x.label}><strong>{x.met?"Present":"Check"}</strong> · {x.label}</p>)}
   {flags.map(f=><p className={c.flag} key={f}>{f}</p>)}
   <h3>Current arrangements</h3>
   {!context.projection?<p>No current profile available. Confirm any exemptions separately.</p>:<>
    <small>{context.profile} · {context.day} · {context.zone} · Preview only. Earlier findings stay as recorded.</small>
    {!context.projection.arrangements.length&&<p>No current arrangements recorded.</p>}
    {context.projection.arrangements.map(x=><p key={description(x)}>{description(x)} · {x.review&&context.day&&x.review<=context.day?"Review due":"Review"} {x.review} · {x.until?"Through "+x.until:"Ongoing"}</p>)}
   </>}
   {!!groups.length&&<><h3>Learning area matches</h3>
    <small>Each reference gives the submission revision and example number. A single example can support several areas. Unmatched areas are prompts for review only.</small>
    {groups.map(x=><div key={x.area} className={c.row}><strong>{x.area}{x.target?" · Focus":""}</strong>
     <span>{x.exempt?"Exempt in preview":x.refs.join(", ")||"No text match"}</span></div>)}</>}
   {!!current.samples.length&&<details><summary>Check matches and exclusions ({current.samples.length})</summary>
    {current.samples.map(x=><article key={x.ref} className={c.entry}>
     <strong>{x.ref} · {x.sample.title}</strong><small>{x.sample.observed_on}</small>
     {x.issue?<p>Excluded from count · {x.issue}</p>:<>
      {x.match.hits.map(h=><p key={h.area}>{h.area} · {h.found.join(", ")}</p>)}
      {!!x.match.overlap.length&&<p>Focus words · {x.match.overlap.join(", ")}</p>}
      {!x.match.hits.length&&!x.match.overlap.length&&<p>Inspect manually. No matching terms.</p>}
      {x.match.brief&&<small>Brief observation · Fewer than eight words</small>}
     </>}
     <p>{x.sample.body}</p>
    </article>)}
   </details>}
  </section>
  {!!history.length&&<Comparison current={current} history={history}/>}
  {r.state==="ready"&&<>
   <small>Question drafts and unsaved decisions clear when you leave or hide this tab. Check the original evidence before deciding.</small>
   {children(context.token,questions,current.eligible.map(x=>x.ref+" · "+x.sample.title))}
  </>}
 </>;
}
