"use client";
import {exceptionFor,releaseReview} from "./legislativeExceptions";
import {useState} from "react";
import c from "./knowledge.module.css";
import s from "./review.module.css";

type Citation={
 id:string;version:number;title:string;url:string;role:string;state:string;starts:string|null;ends:string|null;
 due:string;observed:string|null;detail:string|null;health:string;changed:boolean;anchor:number|null;
};
export const currencyLabels={"D":"Dated instrument or amendment","T":"Provision checked · commencement unresolved","G":"Agency guidance · verify legal basis","V":"Current official text needed","P":"Phased or limited commencement"} as const;
type Recovery={ids:string[];original:string;url:string;extra?:string;kind:string;cite:string;review:string;primary:boolean};
export const sourceLevels={Text:"Legislative text checked",Indexed:"Indexed text only",Procedure:"Agency procedure",Partial:"Incomplete evidence"} as const;
type ProvisionCheck={ids:string[];cite:string;note:string;links:string[];level:keyof typeof sourceLevels};
type Currency={checks?:ProvisionCheck[];checkedOn?:string;reviewQuestion?:string;recovery?:Recovery[];gapReview?:string;status:keyof typeof currencyLabels;citation:string;review:string;date:string|null;sources:string[];manual:{ids:string[];url:string|null}[]};
export type Audit={
 dossier?:Record<string,DocumentRecord>;contributed?:boolean;ready?:number;signed?:boolean;firstSigned?:string|null;
 checkpoint?:{currency?:Currency;evidence?:{
  provisions?:Record<string,{kind:string;cite:string;url:string|null;scope?:string;edition?:string;dateUrl?:string}>;
  recheck?:{cite:string;summary:string;remaining:string;url:string;timing?:string;action?:string;source?:string;title?:string}|null;
  routes:Record<string,string>;locators:Record<string,string>;prior:"Gap"|"Verify"|"Match";type:string;effective:string|null;extra:{title:string;url:string}[]};asOf:string;rule:string;label:string;finding:"Gap"|"Verify"|"Match";source:string;locator:string;analysis:string;supplement:string|null;windows:number;applicable:number};
 milestones:{date:string;label:string;active:boolean}[];stage:string;focus:string;revision:number;refs:Citation[];failures:number;undated:number;total:number;
 local:number;conditional:number;alternatives:number;unmapped:number;violations:number;holds:string[];
 stamp:string;seq:number;decision:string|null;note:string|null;prior:string|null;recorded:string|null;own:boolean;fresh:boolean
};
export type Assessment={entry?:Record<string,unknown>;region:string;seq:number;stamp:string;decision:string;note:string;checks:Record<string,boolean>};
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
type DocumentRecord={
 label:string;mode:string;basis:string;policy:boolean;ready:boolean;recorded:string|null;mine:boolean|null;current:boolean;
 entry:null|{historyUrl?:string;amendment?:string;kind:string;url?:string;citation:string;edition:string;starts?:string;ends?:string;dateProof:string;exceptions:string;scope:string}
};
type ReviewProps={region:string;a:Audit;busy:boolean;submit:(v:Assessment)=>void};
function Provision({region,a,busy,submit,id,item,guidance}:ReviewProps&{id:string;item:DocumentRecord;guidance:boolean}){
 const [kind,setKind]=useState(item.policy?"policy":guidance?"guidance":"primary");
 const policy=kind==="policy",doc=item.entry;
 return <details>
  <summary>{item.ready?"Evidence current":doc?"Recheck required":"Evidence pending"} · {item.label}</summary>
  <p>{item.mode} · {item.basis}</p>
  {doc&&<div className={c.reference}>
   <strong>{doc.kind} · {doc.citation} · {doc.edition}</strong>
   {doc.url&&<a href={doc.url} target="_blank" rel="noreferrer">{doc.url} ↗</a>}
   {doc.starts&&<span>{doc.starts} through {doc.ends??"open end"}</span>}
   {doc.historyUrl&&<a href={doc.historyUrl} target="_blank" rel="noreferrer">Amendment history ↗</a>}
   {doc.amendment&&<span>Amendments and transitions · {doc.amendment}</span>}
   <span>Date basis · {doc.dateProof}</span><span>Scope · {doc.scope}</span><span>Exceptions · {doc.exceptions}</span>
   <small>{item.mine?"Your submission":"Registrar submission"} · {item.recorded?.slice(0,16)} UTC</small>
   {!item.ready&&<strong>{item.current?"Check the date window and review age.":"The underlying framework or sources changed."}</strong>}
  </div>}
  <form onSubmit={event=>{
   event.preventDefault();
   const form=new FormData(event.currentTarget);
   const value=(name:string)=>String(form.get(name)??"").trim();
   submit({region,seq:a.seq,stamp:a.stamp,decision:"attest",note:value("scope"),checks:{},
    entry:{id,kind,citation:value("citation"),edition:value("edition"),dateProof:value("dateProof"),exceptions:value("exceptions"),read:form.has("read"),
     ...(!policy?{historyUrl:value("historyUrl"),amendment:value("amendment"),url:value("url"),starts:value("starts"),...(value("ends")?{ends:value("ends")}:{})}:{})}});
  }}>
   <fieldset disabled={busy}>
    <legend>{doc?"Replace evidence and reopen review":"Record evidence"}</legend>
    <label>Authority type<select value={kind} onChange={e=>setKind(e.target.value)}>
     <option value="primary">Primary legal text</option>
     {guidance&&<option value="guidance">Agency guidance</option>}
     {item.policy&&<option value="policy">Product or local choice</option>}
    </select></label>
    {!policy&&<label>Official source URL<input type="url" name="url" placeholder="https://…" required maxLength={1200}/></label>}
    <label>{policy?"Policy reference":"Instrument and exact provision"}<input name="citation" required minLength={4} maxLength={800}/></label>
    <label>Version or consolidation checked<input name="edition" required minLength={4} maxLength={800}/></label>
    {!policy&&<>
     <label>Official amendment history, commencement order or guidance revision URL<input type="url" name="historyUrl" placeholder="https://…" required maxLength={1200}/></label>
     <label>Identify amendments, savings and affected cohorts, or explain how you checked that none apply<textarea name="amendment" required minLength={24} maxLength={800}/></label>
     <label>{kind==="primary"?"Commencement date":"Guidance applies from"}<input name="starts" type="date" required/></label>
     <label>Last applicable day, if known<input name="ends" type="date"/></label>
    </>}
    <label>{policy?"Why statutory commencement does not apply":"Cite the commencement clause, order or date authority and explain transitions"}<textarea required name="dateProof" minLength={16} maxLength={800}/></label>
    <label>Scope, responsible parties and applicable routes<textarea name="scope" required minLength={24} maxLength={1200}/></label>
    <label>Exceptions, exclusions and alternatives, or basis for finding none<textarea name="exceptions" required minLength={16} maxLength={800}/></label>
    <label className={c.tick}><input type="checkbox" name="read" required/>I read the cited material and checked this rule, its dates and exceptions.</label>
    <button className={s.secondary}>Record evidence</button>
   </fieldset>
  </form>
 </details>;
}
export function RegulatoryReview({region,a,busy,submit}:{region:string;a:Audit;busy:boolean;submit:(v:Assessment)=>void}){
 const point=a.checkpoint,source=a.refs.find(x=>x.id===point?.source);
 const confirm=a.stage==="Second review";
 const current=point?.currency;
 const readiness=releaseReview(region,a,current?.manual);
 const flagged=point?.finding==="Verify"&&!!point.evidence?.recheck?.action;
 const requiredChecks=flagged?{...checks,finding:"I resolved the flagged issue against the operative text and explained the result below."}:checks;
 const held=a.holds.length>0;
 const evidence=confirm&&(a.own||a.contributed);
 return <section className={c.audit} aria-label={region+" regulatory assurance"}>
  <h3>Regulatory assurance · {a.stage}</h3>
  {readiness&&<div className={c.reference}>
   <strong>4.8P.12 · {readiness.count} rules · Release withheld</strong>
   {readiness.gap&&<div>
    <strong>{readiness.gap.title} · Source outstanding</strong>
    <p>{readiness.gap.evidence}</p>
    {readiness.gap.links.map(([label,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{label} ↗ </a>)}
   </div>}
   {readiness.reasons.map(reason=><p key={reason}>{reason}</p>)}
   <p>Only an independent second registrar can confirm the review. A separate release decision is required.</p>
  </div>}
  {point&&<div className={c.reference}>
   <strong>{a.signed?"Assessment signed":point.finding==="Match"?"Selected point aligned":point.finding==="Gap"?"Coverage gap":"Verification needed"} · {point.asOf}</strong>
   {current&&<div className={c.reference}>
    <strong>{currencyLabels[current.status]}{current.date?" · "+current.date:""}</strong>
    {current.gapReview&&<p>4.8P.9 · {current.gapReview} · Independent review required</p>}
    <span>{current.citation}</span><p>{current.review}</p>
    {current.sources.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer">{i+1} · {new URL(url).hostname} ↗</a>)}
    <small>Only the selected rule is compared here. Confirm the applicable version for every rule. Dates refer to the cited instrument or phase.</small>
   </div>}
   <span>{point.label} · {point.rule}</span>
   <p>{point.analysis}</p>
   {current?.reviewQuestion&&<div><strong>Independent review · {point.finding}</strong><p>{current.reviewQuestion}</p></div>}
   <span>{point.locator}</span>
   {point.evidence&&<>
    {point.evidence.recheck?<div>
     <strong>{a.signed?"Independent review recorded":"Independent review pending"}</strong>
     <p>{point.evidence.recheck.action??point.evidence.recheck.remaining}</p>
     {!current&&point.evidence.recheck.timing&&<p>Timing · {point.evidence.recheck.timing}</p>}
     {point.evidence.recheck.source&&<a href={point.evidence.recheck.source} target="_blank" rel="noreferrer">{point.evidence.recheck.title} ↗</a>}
     <a href={point.evidence.recheck.url} target="_blank" rel="noreferrer">Review source · 21 December 2026 ↗</a>
    </div>:<small>{point.evidence.type} · {point.evidence.effective?"Cited provision or edition from "+point.evidence.effective:"Commencement not established here"}</small>}
    {point.evidence.prior==="Gap"&&<strong>Original gap revised in preview</strong>}
   </>}
   {source&&<a href={source.url} target="_blank" rel="noreferrer">{source.title} · {source.health} ↗</a>}
   {point.evidence?.extra.map(link=><a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.title} · manual reference ↗</a>)}
   {!point.evidence&&point.supplement&&<a href={point.supplement} target="_blank" rel="noreferrer">Additional research source · outside automated checks ↗</a>}
   <small>One comparison in a preview with {point.applicable} required or prohibited entries and {point.windows} calculated windows. This comparison alone cannot establish legal compliance.</small>
  </div>}
  {point?.evidence&&<details>
   <summary>Rule evidence · {a.ready??0} current · {Object.keys(point.evidence.locators).length} of {Object.keys(point.evidence.routes).length} with evidence notes</summary>
   <p>Evidence notes identify legislation, agency guidance and product choices. Use the current official text for legal duties. Source addresses and legal conclusions require human verification. Verify the operative edition, scope and exceptions before approval. Access controls come from platform policy.</p>
   {Object.entries(point.evidence.routes).map(([id,ref])=>{
    const recovery=current?.recovery?.find(m=>m.ids.includes(id));
    const resolution=exceptionFor(region,id,a.revision);
    const detail=current?.checks?.find(m=>m.ids.includes(id));
    const manual=current?.manual.find(m=>m.ids.includes(id));
    const target=a.refs.find(row=>row.id===ref);
    const provision=point.evidence?.provisions?.[id];
    return <div key={id} className={c.reference}>
     <strong>{id.replace(/_/g," ")}</strong>
     <small>{provision?.dateUrl?"Enacted text · check current consolidation":provision?.kind??"Earlier research pointer"}</small>
     {provision?.scope&&<p>{provision.scope}</p>}
     {provision?.dateUrl&&<><span>{provision.edition}</span><a href={provision.dateUrl} target="_blank" rel="noreferrer">Legislative summary · effective date ↗</a></>}
     <span>{point.evidence?.locators[id]??"Provision still to locate"}</span>
     {provision?.url&&provision.url!==target?.url&&<a href={provision.url} target="_blank" rel="noreferrer">Provision review source ↗</a>}
     {target?<a href={target.url} target="_blank" rel="noreferrer">{target.title} · {target.health} ↗</a>:<span>Source unavailable</span>}
     {resolution&&<div>
      <strong>Proposed interpretation · {resolution.cite}</strong>
      <p>{resolution.position}</p><p>Before sign-off · {resolution.verify}</p>
      {resolution.links.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer">{i+1} · {new URL(url).hostname} ↗ </a>)}
     </div>}
     {detail&&<div>
      <strong>{sourceLevels[detail.level]} · {current?.checkedOn}</strong>
      <p>{detail.cite} · {detail.note}</p>
      {detail.links.map((url,i)=><a href={url} key={url} target="_blank" rel="noreferrer">{i+1} · {new URL(url).hostname} ↗ </a>)}
      <p>{manual?"Confirm the current primary publication and scope.":"Check applicability and currency before signing."}</p>
      {recovery&&<details><summary>Earlier evidence · 4.8P.9</summary>
       <p>{recovery.review}</p>
       <a href={recovery.url} target="_blank" rel="noreferrer">Previous document ↗ </a>
       {recovery.extra&&<a href={recovery.extra} target="_blank" rel="noreferrer">Cross-check ↗ </a>}
       <a href={recovery.original} target="_blank" rel="noreferrer">Original address ↗</a>
      </details>}
     </div>}
     {!detail&&recovery&&<div>
      <strong>{recovery.cite} · {recovery.kind}</strong>
      <p>{recovery.review}</p>
      <a href={recovery.url} target="_blank" rel="noreferrer">Read source ↗</a>{" "}
      {recovery.extra&&<a href={recovery.extra} target="_blank" rel="noreferrer">Cross-check reference ↗</a>}{" "}
      <a href={recovery.original} target="_blank" rel="noreferrer">Original address ↗</a>
      <p>{recovery.primary&&!manual?"Legislative text located. Verify currency and applicability.":"Current primary publication still requires manual confirmation."}</p>
     </div>}
     {!recovery&&manual&&<p>Direct retrieval was inconclusive on 21 December. Verify this provision manually. {manual.url&&<a href={manual.url} target="_blank" rel="noreferrer">Additional research lead ↗</a>}</p>}
     {a.dossier?.[id]&&<Provision key={id+(a.dossier[id].recorded??"")} item={a.dossier[id]} id={id} region={region} a={a} busy={busy} submit={submit} guidance={provision?.kind==="Guidance"}/>}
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
  {a.signed&&<p>Signed by two registrars · {a.firstSigned?.slice(0,16)} and {a.recorded?.slice(0,16)} UTC · advisory only</p>}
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
    if(decision!=="gap"&&flagged&&String(form.get("note")??"").trim().replace(/\s+/g," ").length<64){window.alert("Explain the finding in at least 64 characters, excluding repeated spaces.");return}
    if(decision)submit({region,seq:a.seq,stamp:a.stamp,decision,note:String(form.get("note")??""),
     checks:Object.fromEntries(Object.keys(requiredChecks).map(k=>[k,form.has(k)]))});
   }}>
    {held?<p>Resolve the listed issues before confirming a review.</p>:evidence?<p>The second registrar must be independent of the first reviewer and all current evidence submissions.</p>:
     <fieldset disabled={busy}><legend>Confirm each check to complete the review</legend>
      {Object.entries(requiredChecks).map(([k,label])=><label className={c.tick} key={k}><input type="checkbox" name={k} required/>{label}</label>)}
     </fieldset>}
    {flagged&&<p>For approval, explain how the flagged issue was resolved, including the date basis and applicable exception. Use at least 64 characters. Record a gap if unresolved.</p>}
    <label>Evidence or gap<textarea name="note" minLength={24} maxLength={1200} required placeholder="Cite the official section, effective dates, affected rule and any outstanding gap. Exclude personal details."/></label>
    <p>Gap notes require 24 characters. Reviews expire after {a.failures?30:90} days or sooner if the evidence changes. Review never enables enforcement.</p>
    <div className={s.actions}>
     {!held&&!evidence&&<button className={s.primary} disabled={busy} value={confirm?"confirm":"review"}>{confirm?"Confirm second review":"Submit for second review"}</button>}
     <button className={s.secondary} disabled={busy} formNoValidate value="gap">Record gap</button>
    </div>
   </form>
  </details>
 </section>;
}
