import {useState} from "react";
import {availableRevision,sourceActions,type Directory,type Source,type Profile,type Change} from "../rules";
import s from "./review.module.css";

type Update=(operation:Change,code:string|null,source?:Source)=>void;
const actions={checked:"Record source check",flag:"Flag for review",map:"Set preview default",clear:"Clear preview default"};
const log={checked:"Source checked",flag:"Review requested",map:"Default selected",clear:"Default cleared"};
export function SourceList({sources,busy,update}:{sources:Source[];busy?:boolean;update?:Update}){
 if(!sources.length)return null;
 return <details className={s.sample}>
  <summary>{update?"Source register":"Sources at evaluation"} · {sources.length}</summary>
  {update&&<p>A check records that you read the source. It cannot activate a law or certify this profile.</p>}
  {sources.map(r=><article className={s.sample} key={r.source_id}>
   <strong><a target="_blank" rel="noreferrer" href={r.url}>{r.title} ↗</a></strong>
   <small>{r.source_id} · v{r.version} · {r.kind} · {r.review_state}{r.operation==="flag"&&r.review_state!=="flagged"?" · flagged":""}</small>
   <p>{r.scope_note}</p>
   {r.amendment&&<p>{r.amendment}</p>}
   <small>Research date {r.researched_on} · Review by {r.review_due}</small>
   {r.kind==="legislation"&&<small>Legal effect · {r.effective_from??"commencement unverified"}{r.effective_to?" through "+r.effective_to:""}</small>}
   {update&&<div className={s.actions}>{sourceActions(r).map(a=>
    <button key={a} className={s.secondary} disabled={busy} onClick={()=>update(a,r.jurisdiction,r)}>{actions[a]}</button>)}</div>}
  </article>)}
 </details>;
}
export function Legislation({directory:d,profiles,current,select,update,busy}:{
 directory:Directory;profiles:Profile[];current:Profile;select:(i:number)=>void;update:Update;busy:boolean
}){
 const [country,setCountry]=useState(""),[code,pick]=useState("");
 const regions=d.regions.filter(r=>!country||r.country===country);
 const target=regions.find(r=>r.code===code);
 const index=availableRevision(profiles,code);
 const mapped=d.regions.find(r=>r.code===d.mapped);
 return <section>
  <h3>Jurisdiction directory</h3>
  <p>{d.regions.length} jurisdictions · {d.regions.filter(r=>r.available).length} reference profiles · Authority default · {mapped?.name??"Unassigned"}</p>
  {mapped&&<p>Changing or clearing the default starts a new configuration. Previous settings and officer permissions stay in history and do not carry over.</p>}
  <label>Country<select disabled={busy} value={country} onChange={e=>{setCountry(e.target.value);pick("")}}>
   <option value="">All countries</option>
   {[...new Set(d.regions.map(r=>r.country))].map(c=><option key={c}>{c}</option>)}
  </select></label>
  <label>State, territory or nation<select value={code} disabled={busy} onChange={e=>pick(e.target.value)}>
   <option value="">Browse {regions.length} jurisdictions</option>
   {regions.map(r=><option key={r.code} value={r.code}>{r.name} · {r.code}{r.available?" · preview":""}</option>)}
  </select></label>
  {target&&<p>{target.country} · {target.kind} · {target.name}{index===-1?" · No current profile. No rules are inferred.":""}</p>}
  <div className={s.actions}>
   {index>=0&&<button className={s.secondary} disabled={busy} onClick={()=>select(index)}>Open {target?.name} preview</button>}
   {index>=0&&code!==d.mapped&&<button className={s.secondary} disabled={busy} onClick={()=>update("map",code)}>{actions.map}</button>}
   {mapped&&<button className={s.link} disabled={busy} onClick={()=>update("clear",null)}>{actions.clear}</button>}
  </div>
  <details><summary>Recent authority changes · {d.changes.length}</summary>
   {d.changes.map(h=><p key={h.seq}>#{h.seq} · {log[h.operation]} · {h.jurisdiction} {h.source_id} {h.version?"v"+h.version:""} · {new Date(h.recorded_at).toISOString()}</p>)}
  </details>
  <h3>Previewing {current.jurisdiction}</h3>
  <SourceList sources={current.sources??[]} busy={busy} update={update}/>
 </section>;
}
