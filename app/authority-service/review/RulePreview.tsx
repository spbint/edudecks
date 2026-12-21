"use client";
import {InstructionTime} from "./InstructionTime";
import {routeOptions} from "../rules";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {Legislation,SourceList} from "./Legislation";
import {availableRevision,visibleRules,type Change,type Directory,type Source,factNames,fieldsFor,scenario,type Profile,type Preview} from "../rules";
import type {ReviewAction} from "../workspace";
import s from "./review.module.css";

type Saved={id:string;recorded_at:string;result:Preview;inputs:ReturnType<typeof scenario>};
type Catalogue={directory:Directory;profiles:Profile[];history:Saved[]};
const labels:Record<string,string>={required:"Required in scenario",safeguard:"Protected",optional:"Family choice",local:"Staff option",
 disabled:"Off",blocked:"Prohibited",outside:"Does not apply",review:"Needs review",upcoming:"Upcoming",in_window:"Window open"};
const handling:Record<string,string>={private:"Keep privately",inspect:"Available for inspection",submit:"Submit",attest:"Confirm only"};
function Output({value:v}:{value:Preview}){
 const filing=v.sources?.find(source=>source.source_id==="US-WI-HOMER-KB"&&source.status==="reference");
 return <section aria-label="Scenario result">
  <h3>{v.profile} · revision {v.revision} · {v.day}</h3>
  <p>{v.zone} · Engine {v.engine} · {filing?<a href={filing.url} target="_blank" rel="noreferrer">{filing.title}</a>:v.url?<a href={v.url} target="_blank" rel="noreferrer">{v.source}</a>:v.source}</p>
  {v.source_review&&<p>Source review outstanding. These results are illustrative only.</p>}
  {v.review&&<p className={s.alert}>Human review needed. No adverse decision has been made.</p>}
  {v.configuration&&<p>Authority baseline #{v.configuration.version} · Internal steps enabled · {Object.keys(v.configuration.settings).filter(k=>k.startsWith("staff.")&&v.configuration?.settings[k]).map(k=>v.configuration?.options[k]).join(", ")||"None"}</p>}
  <SourceList sources={v.sources??[]}/>
  {visibleRules(v).map(r=><article className={s.sample} key={r.id}>
   <strong>{labels[r.status]??r.status} · {r.label}</strong>
   <small>{r.owner} · {r.module} · {r.mode}</small>
   <p>{r.reason} {r.missing.map(k=>factNames[k]??k).join(", ")}</p>
   {!r.opens&&r.due&&<p>Due by {r.due}</p>}
   {r.opens&&<p>From {r.opens} through {r.due} inclusive</p>}
   {["required","optional","in_window","upcoming","local"].includes(r.status)&&<>
    {r.handling&&<p>{handling[r.handling]}</p>}
    {r.choices&&<p>Choose one · {r.choices.join(" or ")}</p>}
   </>}
   <small>{r.basis}</small>
  </article>)}
 </section>;
}
export function RulePreview({action}:{action:ReviewAction}){
 const [catalogue,set]=useState<Catalogue|null>(null),[index,pick]=useState(0);
 const [result,show]=useState<Preview|null>(null),[busy,lock]=useState(false);
 const [note,say]=useState(""),[reload,retry]=useState(0);
 const epoch=useRef(0);
 useEffect(()=>{
  async function refresh(){
   const token=++epoch.current;
   set(null);pick(0);show(null);say("");lock(false);
   if(document.hidden)return;
   try{
    const r=await action("rules",{command:"catalogue"});
    if(token!==epoch.current)return;
    const c=r.data as Catalogue;
    if(r.error||!c?.profiles?.length)throw Error();
    const initial=availableRevision(c.profiles,c.directory.mapped??"EXAMPLE");
    pick(initial<0?c.profiles.findIndex(q=>q.profile==="EXAMPLE"):initial);
    set(c);
   }catch{if(token===epoch.current)say("Rules unavailable. Check registrar access and refresh.")}
  }
  void refresh();
  document.addEventListener("visibilitychange",refresh);
  return ()=>{epoch.current++;document.removeEventListener("visibilitychange",refresh)};
 },[action,reload]);
 const p=catalogue?.profiles[index];
 const fields=fieldsFor(p?.rules??[]);
 function choose(i:number){pick(i);show(null);say("")}
 async function update(operation:Change,code:string|null,source?:Source){
  if(busy||!catalogue)return;
  const token=++epoch.current;
  lock(true);show(null);say("");
  try{
   const change=await action("legislation",{operation,code,expected:catalogue.directory.seq,
    source:source?.source_id,version:source?.version});
   if(token!==epoch.current)return;
   if(change.error)throw Error();
   const fresh=await action("rules",{command:"catalogue"});
   if(token!==epoch.current)return;
   const c=fresh.data as Catalogue;
   if(fresh.error||!c?.directory)throw Error();
   const next=availableRevision(c.profiles,operation==="map"?code!:operation==="clear"?"EXAMPLE":p?.profile??"EXAMPLE");
   pick(next<0?c.profiles.findIndex(q=>q.profile==="EXAMPLE"):next);
   set(c);say("Authority preview settings refreshed. No case was changed.");
  }catch{if(token===epoch.current){set(null);say("Change unconfirmed. Refresh profiles and check recent changes before retrying.")}}
  finally{if(token===epoch.current)lock(false)}
 }
 async function run(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!p||busy)return;
  const form=new FormData(e.currentTarget);
  const save=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="save";
  const token=++epoch.current;
  const inputs=scenario(p.rules,form);
  lock(true);show(null);say("");
  try{
   const r=await action("rules",{command:save?"save":"preview",profile:p.profile,revision:p.revision,day:form.get("day"),inputs});
   if(token!==epoch.current)return;
   const data=r.data as {result:Preview;saved:string|null;recorded_at:string};
   if(r.error||!data?.result?.preview||data.result.profile!==p.profile||data.result.revision!==p.revision)throw Error();
   show(data.result);
   if(data.saved){
    const entry={id:data.saved,recorded_at:data.recorded_at,inputs,result:data.result};
    set(current=>current?{...current,history:[entry,...current.history].slice(0,10)}:null);
    say("Preview saved to this authority’s history.");
   }
  }catch{if(token===epoch.current)say("Could not confirm the preview. Check dates and reload history before retrying.")}
  finally{if(token===epoch.current)lock(false)}
 }
 return <article className={s.card}>
  <div className={s.title}><h3>Compliance rules · preview</h3>
   <button className={s.link} disabled={busy} onClick={()=>retry(x=>x+1)}>Refresh profiles</button></div>
  <p>Use fictional dates and facts only. This preview covers selected rules. It cannot change a case, approve an exemption or send a notice.</p>
  <p role="status">{busy?"Updating preview…":note||(!catalogue?"Loading rules…":"")}</p>
  {p&&catalogue&&<>
   <Legislation directory={catalogue.directory} profiles={catalogue.profiles} current={p} select={choose} update={update} busy={busy}/>
   <label>Reference profile<select disabled={busy} value={index} onChange={e=>{choose(Number(e.target.value))}}>
    {catalogue.profiles.map((q,i)=><option key={i} value={i}>{q.jurisdiction} · {q.pathway} · v{q.revision}</option>)}
   </select></label>
   <small>Preview coverage · {p.valid_from} to {p.valid_until??"open ended"}</small>
   <InstructionTime key={p.profile} profile={p.profile}/>
   <form key={index} onSubmit={run} onChange={()=>{show(null);say("")}}>
    <fieldset disabled={busy}>
     <label>Scenario date · {p.zone}<input type="date" name="day" required min={p.valid_from} max={p.valid_until??undefined}
      defaultValue={p.today<p.valid_from?p.valid_from:p.valid_until&&p.today>p.valid_until?p.valid_until:p.today}/></label>
     {fields.facts.map(k=><label key={k}>{factNames[k]??k}
      {routeOptions[k]?<select name={k}><option value="">Unknown</option>
       {routeOptions[k].map((name,i)=><option key={name} value={i+1}>{name}</option>)}</select>:k==="grade"||k==="age"?<input type="number" name={k} min={0} max={k==="age"?25:13}/>:
       <select name={k}><option value="">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select>}
     </label>)}
     {fields.dates.map(k=><label key={k}>{factNames[k]??k}<input name={k} type="date"/></label>)}
     {fields.local.map(r=><label key={r.id} className={s.check}><input type="checkbox" defaultChecked={p.configuration?.settings[r.id]??false} name={"local."+r.id}/>{r.label} · preview only</label>)}
     <div className={s.actions}><button className={s.primary} value="preview">Evaluate rules</button>
      <button className={s.secondary} value="save">Evaluate and save preview</button></div>
    </fieldset>
   </form>
   {result&&<Output value={result}/>}
   <h3>Last 10 saved previews</h3>
   {!catalogue.history.length&&<p>No saved previews for this authority.</p>}
   {catalogue.history.map(h=><details key={h.id}>
    <summary>{h.result.profile} · v{h.result.revision} · saved {new Date(h.recorded_at).toLocaleString("en-AU",{timeZone:"UTC"})} UTC</summary>
    <p>{Object.entries({...h.inputs.facts,...h.inputs.dates,...h.inputs.local}).map(([k,v])=>(factNames[k]??k)+" — "+String(v)).join(" · ")||"No inputs supplied"}</p>
    <Output value={h.result}/>
   </details>)}
  </>}
 </article>;
}
