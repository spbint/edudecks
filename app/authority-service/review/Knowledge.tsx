"use client";
import {useState,useEffect} from "react";
import type {ReviewAction} from "../workspace";
import s from "./review.module.css";
import c from "./knowledge.module.css";

import {RegulatoryReview,currencyLabels,sourceLevels,stages,type Audit,type Assessment} from "./RegulatoryReview";

type Gate={
 state:"Quarantined"|"Eligible"|"Staged"|"Withdrawn"; blocker:string|null; event:number;
 canStage:boolean; canWithdraw:boolean; last:"stage"|"withdraw"|null; recorded:string|null; reason:string|null;
};
type Decision={region:string;revision:number;stamp:string;seq:number;event:number;operation:"stage"|"withdraw";reason:string};
type Brief={
 release?:Gate;
 audit?:Audit;
 country:string;kind:string;name:string;jurisdiction:string;title:string;topic:string;summary:string;
 transition_note:string;commencement:string|null;researched:string;revisit:string;url:string;source_kind:string;
 status:string;preview:boolean;observed:string|null;health:string;confidence:string;detail:string|null;
 edition:number;version:number;seq:number;baseline:number|null;finding:string|null;reason:string|null;recorded:string|null
};
const queues=[
 ["mine","Awaiting my independent review"],["stageable","Ready for my staging decision"],
 ["release/Quarantined","Quarantined"],["release/Eligible","Eligible"],
 ["release/Staged","Staged"],["release/Withdrawn","Withdrawn"]
] as const;
function inQueue(row:Brief,id:string){
 if(id==="mine")return row.audit?.stage==="Second review"&&!row.audit.own&&!row.audit.contributed;
 if(id==="stageable")return row.release?.canStage===true;
 return row.release?.state===id.slice(8);
}
const countries=[["AU","Australia"],["GB","United Kingdom"],["US","United States"]];
function ReleasePanel({row,busy,decide}:{row:Brief;busy:boolean;decide:(d:Decision)=>void}){
 const {release:g,audit:a}=row;
 if(!g||!a)return <p role="status">Release controls unavailable. Refresh before making a decision.</p>;
 const operation=g.canWithdraw?"withdraw":g.canStage?"stage":null;
 return <section className={c.reference} aria-label={row.name+" staging controls"}>
  <h3>{g.state} · Revision {a.revision} · Review {a.seq}</h3>
  <p>{g.blocker??(g.state==="Staged"?"Staged for this authority only. Live rules are unchanged.":g.canStage?"The confirming registrar can now stage this revision.":"Only the independent confirming registrar can stage this revision.")}</p>
  {a.stage==="Second review"&&<p>{a.own||a.contributed?"A different registrar who did not contribute evidence must confirm.":"Check the evidence and the first review below before confirming."}</p>}
  {g.last&&<details><summary>Last decision · {g.last==="stage"?"Stage":"Withdraw"} · {g.recorded?.slice(0,16)} UTC</summary><p>{g.reason}</p></details>}
  {operation&&<details key={[a.stamp,a.seq,g.event,operation].join("/")}>
   <summary>{operation==="stage"?"Stage this revision":"Withdraw staging decision"}</summary>
   <form onSubmit={e=>{
    e.preventDefault();
    const reason=String(new FormData(e.currentTarget).get("reason")??"").trim();
    decide({operation,reason,region:row.jurisdiction,revision:a.revision,stamp:a.stamp,seq:a.seq,event:g.event});
   }}>
    <label>Decision reason<textarea required name="reason" minLength={24} maxLength={800} placeholder="Explain the evidence or reason for withdrawal. Exclude personal details."/></label>
    <label><input required type="checkbox"/> I have checked {row.name}, revision {a.revision}. This decision applies only to this authority’s staging register.</label>
    <button disabled={busy} className={s.primary}>{operation==="stage"?"Stage":"Withdraw"} {row.jurisdiction}</button>
   </form>
  </details>}
 </section>;
}
function Entry({row:r,busy,submit,assess,decide}:{decide:(d:Decision)=>void;assess:(v:Assessment)=>void;row:Brief;busy:boolean;submit:(r:Brief,finding:string,reason:string)=>void}){
 const manual=r.health!=="Current";
 const expired=new Date().toISOString().slice(0,10)>=r.revisit;
 return <section className={s.card}>
  <small>{r.jurisdiction} · {r.kind} · Research edition {r.edition}</small>
  <h2>{r.name}</h2>
  <div className={c.pills}><span>{r.topic}</span><span>{r.confidence}</span><span>{r.preview?"Framework preview":"Research only"}</span></div>
  <ReleasePanel row={r} busy={busy} decide={decide}/>
  {r.audit&&<RegulatoryReview region={r.jurisdiction} a={r.audit} busy={busy} submit={assess}/>}
  <h3>What to check</h3><p>{r.summary}</p>
  <h3>Timing and transitions</h3><p>{r.transition_note}</p>
  <p>Commencement · {r.commencement??"Date unverified"}</p>
  <h3>Primary reference</h3>
  <p><a href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a></p>
  <small>{r.source_kind} · {r.status==="watch"?"Watch only":"Framework reference"} · v{r.version}</small>
  <dl className={c.meta}>
   <dt>Researched</dt><dd>{r.researched}</dd><dt>Review by</dt><dd>{r.revisit}</dd>
   <dt>Monitor</dt><dd>{r.health} · {r.detail??"Awaiting check"}</dd>
   <dt>Last attempt</dt><dd>{r.observed?new Date(r.observed).toISOString().slice(0,16).replace("T"," ")+" UTC":"Pending"}</dd>
  </dl>
  {r.finding&&<p>Last local assessment · {r.finding==="checked"?"Checked":r.finding==="manual"?"Manually checked":"Question raised"} · {r.recorded?.slice(0,10)}<br/>{r.reason}</p>}
  <details key={r.seq}><summary>Record a primary reference check</summary>
   <form onSubmit={e=>{
    e.preventDefault();const finding=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null)?.value;
    if(finding)submit(r,finding,String(new FormData(e.currentTarget).get("reason")??""));
   }}>
    <p>Read the linked source and record what you confirmed or what needs investigation. This assessment stays with your authority and cannot activate a rule.</p>
    <label>Review note<textarea name="reason" minLength={manual?24:8} maxLength={800} required placeholder="Cite the relevant section and record your finding. Exclude personal details."/></label>
    {manual&&<p>Open the official source directly. Cite the section and finding in at least 24 characters. A manual check expires within 30 days and leaves the monitor status unchanged.</p>}
    {expired&&<p>The research edition is due for revision. Raise a question for follow-up.</p>}
    <div className={s.actions}>
     <button className={s.primary} value={manual?"manual":"checked"} disabled={busy||r.health==="Replaced"||expired}>{manual?"Record manual check":"Confirm research"}</button>
     <button className={s.secondary} value="question" disabled={busy}>Raise question</button>
    </div>
   </form>
  </details>
 </section>;
}
export function Knowledge({action,watch}:{action:ReviewAction;watch:()=>void}){
 const [rows,set]=useState<Brief[]>([]),[busy,wait]=useState(true),[message,say]=useState("");
 const [country,choose]=useState(""),[term,search]=useState(""),[filter,limit]=useState(""),[picked,pick]=useState(""),[compare,pair]=useState("");
 useEffect(()=>{
  let live=true;
  action("knowledge",{}).then(r=>{if(live&&Array.isArray(r.data))set(r.data)})
   .catch(()=>{}).finally(()=>{if(live)wait(false)});
  return ()=>{live=false};
 },[action]);
 async function update(r?:Brief,finding?:string,reason?:string,audit?:Assessment,release?:Decision){
  wait(true);say("");
  try{
   if(audit&&audit.note.trim().replace(/\s+/g," ").length<24){say("Add at least 24 characters of evidence or describe the gap.");return}
   if(release&&release.reason.replace(/\s+/g," ").length<24){say("Explain the decision in at least 24 characters.");return}
   const data=release?{release}:audit?{audit}:r?{jurisdiction:r.jurisdiction,edition:r.edition,seq:r.seq,baseline:r.baseline,finding,reason}:{};
   const response=await action("knowledge",{data});
   if(response.error||!Array.isArray(response.data)){say(response.error?.code==="PT409"?"This review has changed. Refresh before deciding.":"Decision unavailable. Refresh the register and check the current revision, holds and reviewer permissions.");return}
   set(response.data);
   if(release){
    const updated=(response.data as Brief[]).find(x=>x.jurisdiction===release.region);
    say(updated?.release?.event===release.event+1?release.region+" · "+updated.release.state+". Live rules unchanged.":"Refresh to verify this decision.");
    return;
   }
   say(audit?.decision==="attest"?"Rule evidence recorded. Review the updated holds.":audit?"Framework assessment recorded.":r?r.name+" assessment recorded.":"Register refreshed.");
  }catch{say("Connection interrupted. Refresh before retrying.")}
  finally{wait(false)}
 }
 const visible=rows.filter(r=>(!country||r.country===country)&&
  [r.name,r.jurisdiction,r.title,r.topic,r.summary,r.transition_note].join(" ").toLowerCase().includes(term.trim().toLowerCase())&&
  (!filter||(queues.some(([id])=>id===filter)?inQueue(r,filter):filter.startsWith("source/")?r.audit?.checkpoint?.currency?.checks?.some(c=>c.level===filter.slice(7)):filter==="recovered"?!!r.audit?.checkpoint?.currency?.recovery?.length:filter==="gap"?r.audit?.checkpoint?.currency?.gapReview?.startsWith("Open"):filter==="manualSource"?!!r.audit?.checkpoint?.currency?.manual.length:filter.startsWith("currency/")?r.audit?.checkpoint?.currency?.status===filter.slice(9):filter==="openFinding"?r.audit?.checkpoint?.finding==="Verify"&&!r.audit?.signed:filter==="historical"?Object.values(r.audit?.checkpoint?.evidence?.provisions??{}).some(p=>p.dateUrl):filter.startsWith("finding/")?r.audit?.checkpoint?.finding===filter.slice(8):filter.startsWith("audit/")?r.audit?.stage===filter.slice(6):filter==="issue"?(r.audit?r.audit.failures>0:r.health!=="Current"):filter==="preview"?r.preview:filter==="research"?!r.preview:r.confidence===filter)));
 const selected=visible.find(x=>x.jurisdiction===picked)??visible[0];
 const other=rows.find(x=>x.jurisdiction===compare&&x!==selected);
 return <div className={s.stack}>
  <section className={s.card}>
   <div className={s.title}><h2>Independent legislative review</h2><button className={s.secondary} onClick={()=>update()} disabled={busy}>Refresh</button></div>
   <p>Check every linked source, then review the framework with another registrar. A current monitor result only confirms retrieval. All profiles remain advisory.</p>
   <div className={s.actions} aria-label="Review and staging queues">
    {queues.map(([id,label])=>
     <button key={id} className={s.secondary} disabled={busy} aria-pressed={filter===id}
      onClick={()=>{choose("");search("");pick("");pair("");limit(filter===id?"":id)}}>
      {label} · {rows.filter(x=>inQueue(x,id)).length}
     </button>)}
   </div>
   {rows.some(x=>x.audit?.dossier)&&<div className={c.pills}>
    <span>Current rule records · {rows.reduce((n,x)=>n+(x.audit?.ready??0),0)} / {rows.reduce((n,x)=>n+Object.keys(x.audit?.dossier??{}).length,0)}</span>
    <span>Independent approvals · {rows.filter(x=>x.audit?.signed).length} / {rows.length}</span>
    <span>Earlier findings awaiting sign-off · {rows.filter(x=>x.audit?.checkpoint?.evidence?.recheck&&!x.audit?.signed).length}</span>
   </div>}
   {rows.length>0&&<div className={c.pills}>{stages.map(stage=><span key={stage}>{stage} · {rows.filter(x=>x.audit?.stage===stage).length}</span>)}</div>}
   <div className={c.countries}>{countries.map(([code,label])=>{
    const group=rows.filter(x=>x.country===code),refs=group.flatMap(x=>x.audit?.refs??[]),current=refs.filter(x=>x.health==="Current").length;
    return <button key={code} aria-pressed={country===code} onClick={()=>{choose(country===code?"":code);pick("")}}>
     <strong>{label}</strong>
     <span>{group.length} briefs · {group.filter(x=>x.preview).length} previews</span>
     <progress aria-label={label+" linked sources"} value={current} max={refs.length||1}/>
     <span>{current}/{refs.length} sources current · {group.filter(x=>x.audit?.stage==="Peer reviewed").length} peer reviewed</span>
    </button>;
   })}</div>
   <div className={s.actions}><button className={s.secondary} onClick={watch}>All monitored sources</button>
    <button className={s.secondary} onClick={()=>{choose("");limit("");search("");pick("");pair("")}}>Clear filters</button></div>
   <p role="status">{busy?"Loading register…":message||(!rows.length?"No research available.":visible.length+" of "+rows.length+" jurisdictions")}</p>
   <div className={c.filters}>
    <label>Search the register<input type="search" placeholder="Place, topic or requirement" value={term} onChange={e=>search(e.target.value)}/></label>
    <label>Coverage<select value={filter} onChange={e=>limit(e.target.value)}>
     <option value="">All briefs</option><option value="issue">Any monitoring issue</option>
     <optgroup label="Independent review and staging">
      {queues.map(([id,label])=><option key={id} value={id}>{label}</option>)}
     </optgroup>
     <optgroup label="4.8P.10 · Rule evidence">{Object.entries(sourceLevels).map(([id,label])=><option key={id} value={"source/"+id}>{label} · {rows.filter(r=>r.audit?.checkpoint?.currency?.checks?.some(c=>c.level===id)).length} jurisdictions</option>)}</optgroup>
     <optgroup label="Legislative currency">{Object.entries(currencyLabels).map(([id,label])=><option key={id} value={"currency/"+id}>{label} · {rows.filter(x=>x.audit?.checkpoint?.currency?.status===id).length}</option>)}<option value="recovered">Source recovery</option><option value="gap">Unresolved evidence gaps</option><option value="manualSource">Manual source check</option></optgroup>
     <optgroup label="Reviewer priorities"><option value="openFinding">Findings awaiting approval</option><option value="historical">Replaced secondary references</option></optgroup>
     <optgroup label="Selected statutory comparison">{["Gap","Verify","Match"].map(x=><option key={x} value={"finding/"+x}>{x} · {rows.filter(r=>r.audit?.checkpoint?.finding===x).length}</option>)}</optgroup>
     <optgroup label="Framework assurance">{stages.map(x=><option key={x} value={"audit/"+x}>{x}</option>)}</optgroup><option value="preview">Framework preview</option><option value="research">No framework</option>
     {["Question raised","Registrar checked","Manually checked","Review due","Recheck edit"].map(x=><option key={x}>{x}</option>)}
    </select></label>
    <label>Jurisdiction<select disabled={!selected} value={selected?.jurisdiction??""} onChange={e=>pick(e.target.value)}>
     {visible.map(x=><option key={x.jurisdiction} value={x.jurisdiction}>{x.name} · {x.audit?.stage??x.health}</option>)}
    </select></label>
    <label>Compare with<select value={other?.jurisdiction??""} disabled={!selected} onChange={e=>pair(e.target.value)}>
     <option value="">Single brief</option>{rows.filter(x=>x!==selected).map(x=><option key={x.jurisdiction} value={x.jurisdiction}>{x.name}</option>)}
    </select></label>
   </div>
  </section>
  {selected?<div className={c.briefs}>{[selected,other].map(x=>x&&<Entry key={x.jurisdiction} row={x} decide={d=>void update(undefined,undefined,undefined,undefined,d)} assess={audit=>void update(undefined,undefined,undefined,audit)} submit={update} busy={busy}/>)}</div>:
   !busy&&!!rows.length&&<p>No matching jurisdictions. Clear filters to return to the full register.</p>}
 </div>;
}

