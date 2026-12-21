"use client";
import c from "./knowledge.module.css";
import s from "./review.module.css";

type Citation={
 id:string;version:number;title:string;url:string;role:string;state:string;starts:string|null;ends:string|null;
 due:string;observed:string|null;detail:string|null;health:string;changed:boolean;anchor:number|null;
};
export type Audit={
 checkpoint?:{evidence?:{
  provisions?:Record<string,{kind:string;cite:string;url:string|null}>;
  recheck?:{cite:string;summary:string;remaining:string;url:string}|null;
  routes:Record<string,string>;locators:Record<string,string>;prior:"Gap"|"Verify"|"Match";type:string;effective:string|null;extra:{title:string;url:string}[]};asOf:string;rule:string;label:string;finding:"Gap"|"Verify"|"Match";source:string;locator:string;analysis:string;supplement:string|null;windows:number;applicable:number};
 milestones:{date:string;label:string;active:boolean}[];stage:string;focus:string;revision:number;refs:Citation[];failures:number;undated:number;total:number;
 local:number;conditional:number;alternatives:number;unmapped:number;violations:number;holds:string[];
 stamp:string;seq:number;decision:string|null;note:string|null;prior:string|null;recorded:string|null;own:boolean;fresh:boolean
};
export type Assessment={region:string;seq:number;stamp:string;decision:string;note:string;checks:Record<string,boolean>};
export const stages=["Investigate","Manual review","Review due","Recheck","Second review","Peer reviewed"];
const checks={
 sources:"I read all linked sources, including those the monitor could not retrieve.",
 dates:"I checked commencement dates, transition rules and filing windows against current law.",
 scope:"I checked the required subjects, records, reports and responsible parties for omissions.",
 exceptions:"I checked alternative routes, exemptions and conflicting requirements.",
 controls:"I verified that local settings preserve statutory duties and private records."
};
function instruction(ref:Citation){
 if(ref.changed)return "Resolve the content change in Regulatory watch.";
 if(ref.health==="Current")return "";
 if(ref.detail==="HTTP 404")return "Find the current official publication and record the replacement citation.";
 if(ref.detail==="Unapproved address")return "Verify the official destination before changing the approved address list.";
 if(ref.detail?.startsWith("HTTP 4"))return "Open the official publication directly and record a dated citation.";
 return "Check the official publication manually and verify the next scheduled result.";
}
export function RegulatoryReview({region,a,busy,submit}:{region:string;a:Audit;busy:boolean;submit:(v:Assessment)=>void}){
 const point=a.checkpoint,source=a.refs.find(x=>x.id===point?.source);
 const confirm=a.stage==="Second review";
 const held=a.holds.length>0;
 const evidence=confirm&&a.own;
 return <section className={c.audit} aria-label={region+" regulatory assurance"}>
  <h3>Regulatory assurance · {a.stage}</h3>
  {point&&<div className={c.reference}>
   <strong>{point.finding==="Match"?"Selected point aligned":point.finding==="Gap"?"Coverage gap":"Verification needed"} · {point.asOf}</strong>
   <span>{point.label} · {point.rule}</span>
   <p>{point.analysis}</p>
   <span>{point.locator}</span>
   {point.evidence&&<>
    {point.evidence.recheck?<div>
     <strong>Independent review pending</strong>
     <p>{point.evidence.recheck.remaining}</p>
     <a href={point.evidence.recheck.url} target="_blank" rel="noreferrer">Review source · 21 December 2026 ↗</a>
    </div>:<small>{point.evidence.type} · {point.evidence.effective?"Cited provision or edition from "+point.evidence.effective:"Commencement not established here"}</small>}
    {point.evidence.prior==="Gap"&&<strong>Original gap revised in preview</strong>}
   </>}
   {source&&<a href={source.url} target="_blank" rel="noreferrer">{source.title} · {source.health} ↗</a>}
   {point.evidence?.extra.map(link=><a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.title} · manual reference ↗</a>)}
   {!point.evidence&&point.supplement&&<a href={point.supplement} target="_blank" rel="noreferrer">Additional research source · outside automated checks ↗</a>}
   <small>One comparison in a preview with {point.applicable} required or prohibited entries and {point.windows} calculated windows. Full legal verification remains open.</small>
  </div>}
  {point?.evidence&&<details>
   <summary>Rule evidence · {Object.keys(point.evidence.locators).length} of {Object.keys(point.evidence.routes).length} with evidence notes</summary>
   <p>Evidence notes identify legislation, agency guidance and product choices. Earlier pointers still need provision checks. Verify the operative edition, scope and exceptions before approval. Access controls come from platform policy.</p>
   {Object.entries(point.evidence.routes).map(([id,ref])=>{
    const target=a.refs.find(row=>row.id===ref);
    const provision=point.evidence?.provisions?.[id];
    return <div key={id} className={c.reference}>
     <strong>{id.replace(/_/g," ")}</strong>
     <small>{provision?.kind??"Earlier research pointer"}</small>
     <span>{point.evidence?.locators[id]??"Provision still to locate"}</span>
     {provision?.url&&provision.url!==target?.url&&<a href={provision.url} target="_blank" rel="noreferrer">Provision review source ↗</a>}
     {target?<a href={target.url} target="_blank" rel="noreferrer">{target.title} · {target.health} ↗</a>:<span>Source unavailable</span>}
    </div>;
   })}
  </details>}
  <p>{a.focus}</p>
  {a.milestones.map(m=><p key={m.date}><strong>{m.date} · {m.active?"In effect for review":"Upcoming"}</strong><br/>{m.label}</p>)}
  {held&&<ul>{a.holds.map(t=><li key={t}>{t}</li>)}</ul>}
  <div className={c.pills}><span>{a.total} entries</span><span>{a.local} local options</span>
   <span>{a.conditional} conditional</span><span>{a.alternatives} with choices</span></div>
  <p>{a.unmapped} unmapped · {a.violations} permission conflicts · {a.undated} references without a recorded start date</p>
  <details open={a.failures>0||a.refs.some(r=>r.changed)}>
   <summary>Linked sources · {a.refs.length-a.failures} of {a.refs.length} current</summary>
   {a.refs.map(ref=><div key={ref.id} className={c.reference}>
    <a href={ref.url} target="_blank" rel="noreferrer">{ref.title} ↗</a>
    <small>{ref.id} · v{ref.version} · {ref.role==="watch"?"Watch only":ref.state}</small>
    <span>{ref.health} · {ref.detail??"No result"}{ref.changed?" · Unresolved change":""}</span>
    <small>Last attempt {ref.observed?.slice(0,16).replace("T"," ")??"pending"}{ref.observed?" UTC":""} · Review by {ref.due}</small>
    <small>Starts {ref.starts??"unverified"}{ref.ends?" · Ends "+ref.ends:""}</small>
    {instruction(ref)&&<strong>{instruction(ref)}</strong>}
   </div>)}
  </details>
  {a.note&&<div className={c.reference}>
   <strong>{a.decision==="gap"?"Gap raised":a.decision==="confirm"?"Second review":"First review"} · {a.recorded?.slice(0,10)}{!a.fresh?" · Recheck needed":""}</strong>
   {a.prior&&<span>First review · {a.prior}</span>}<span>{a.note}</span>
  </div>}
  <details key={a.stamp+a.seq}>
   <summary>{held||evidence?"Report a gap":confirm?"Review independently":"Record framework assessment"}</summary>
   <form onSubmit={e=>{
    e.preventDefault();
    const decision=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null)?.value;
    const form=new FormData(e.currentTarget);
    if(decision)submit({region,seq:a.seq,stamp:a.stamp,decision,note:String(form.get("note")??""),
     checks:Object.fromEntries(Object.keys(checks).map(k=>[k,form.has(k)]))});
   }}>
    {held?<p>Resolve the listed issues before confirming a review.</p>:evidence?<p>Another registrar must complete the second review.</p>:
     <fieldset disabled={busy}><legend>Confirm each check to complete the review</legend>
      {Object.entries(checks).map(([k,label])=><label className={c.tick} key={k}><input type="checkbox" name={k} required/>{label}</label>)}
     </fieldset>}
    <label>Evidence or gap<textarea name="note" minLength={24} maxLength={1200} required placeholder="Cite the official section, effective dates, affected rule and any outstanding gap. Exclude personal details."/></label>
    <p>Use at least 24 characters. Reviews expire after {a.failures?30:90} days or sooner if the evidence changes. Review never enables enforcement.</p>
    <div className={s.actions}>
     {!held&&!evidence&&<button className={s.primary} disabled={busy} value={confirm?"confirm":"review"}>{confirm?"Confirm second review":"Submit for second review"}</button>}
     <button className={s.secondary} disabled={busy} formNoValidate value="gap">Record gap</button>
    </div>
   </form>
  </details>
 </section>;
}
