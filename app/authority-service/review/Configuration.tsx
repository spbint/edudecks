"use client";
import {useState,useEffect,useRef} from "react";
import type {ReviewAction} from "../workspace";
import {compare,canApprove,canSubmit,type Config,type Delta,type Settings} from "../configuration";
import s from "./review.module.css";

type Access=Config|{state:"restricted"|"unmapped";registrar?:boolean};
type Impact={enabled_before:number;enabled_after:number;delta:Delta;restore:number|null;notices:number;case_writes:number};
const at=(stamp:string)=>new Date(stamp).toLocaleString("en-AU",{timeZone:"UTC"})+" UTC";
function Changes({delta,labels}:{delta:Delta;labels:Record<string,string>}){
 return <ul>{Object.entries(delta).map(([key,v])=><li key={key}>{labels[key]??key} · {v.before?"On":"Off"} → {v.after?"On":"Off"}</li>)}</ul>;
}

function Panel({c,run,busy,impact,reset}:{c:Config;busy:boolean;impact:Impact|null;reset:()=>void;
 run:(command:string,data:Record<string,unknown>)=>void}){
 const [settings,set]=useState<Settings>(c.settings);
 const [reason,explain]=useState("");
 const [target,pick]=useState(""),[setting,choose]=useState(""),[days,limit]=useState(30);
 const [restore,select]=useState<number|null>(null);
 const valid=canSubmit(reason),labels=c.options;
 const changed=Object.keys(compare(c.settings,settings)).length>0;
 const send=(cmd:string,values:Record<string,unknown>={})=>run(cmd,{...values,reason:reason.trim(),token:c.token});
 const draft=restore===null?{settings}:{restore};
 const email=(id:string)=>c.staff?.find(x=>x.id===id)?.email??id;
 return <>
  <p><b>{c.profile} · profile v{c.revision} · configuration #{c.version}</b></p>
  <p>{c.protected} protected rule entries. Only internal staff options can change here. A different registrar must approve a registrar’s proposal. A registrar may also approve an officer’s proposal.</p>
  <fieldset disabled={busy}>
   <label>Reason for the next recorded action
    <textarea value={reason} onChange={e=>explain(e.target.value)} rows={2} maxLength={500} placeholder="Explain the operational need. Exclude learner information."/>
   </label>
   <small>8–500 characters · Use a separate reason for each action.</small>
   <h3>Local options</h3>
   {Object.entries(labels).map(([key,label])=><label key={key} className={s.check}>
    <input type="checkbox" checked={settings[key]} disabled={!c.allowed.includes(key)}
     onChange={e=>{reset();select(null);set({...settings,[key]:e.target.checked})}}/>
    {label} · currently {c.settings[key]?"on":"off"}{!c.allowed.includes(key)?" (read only)":""}
   </label>)}
   {restore!==null&&<p>Restoring #{restore} as a new proposal. Changing a switch starts a fresh proposal.</p>}
   <div className={s.actions}>
    <button className={s.primary} disabled={!changed} onClick={()=>send("preview",draft)}>Preview impact</button>
    <button className={s.link} onClick={()=>{reset();set(c.settings);select(null)}}>Reset changes</button>
   </div>
   {impact&&<section className={s.sample}>
    <h3>Proposed changes</h3><Changes delta={impact.delta} labels={labels}/>
    <p>Enabled options · {impact.enabled_before} → {impact.enabled_after}. Applies to future previews for this authority. {impact.case_writes} case changes · {impact.notices} notifications.</p>
    <button className={s.primary} disabled={!valid} onClick={()=>send("propose",{...draft,delta:impact.delta})}>Submit for approval</button>
   </section>}
   <h3>Awaiting review · {c.pending.length}</h3>
   {c.pending.map(p=><section key={p.seq} className={s.sample}>
    <strong>Proposal #{p.seq}{p.mine?" · yours":""}{p.restore!==null?" · restore #"+p.restore:""}</strong>
    <p>{p.reason}</p><Changes delta={p.delta} labels={labels}/>
    {p.stale&&<p>Out of date. Reject this proposal and request a new one.</p>}
    {c.registrar&&<div className={s.actions}>
     {canApprove(c.registrar,p.mine,p.stale)&&<button disabled={!valid} className={s.primary} onClick={()=>send("approve",{proposal:p.seq})}>Approve #{p.seq}</button>}
     <button className={s.secondary} disabled={!valid} onClick={()=>send("reject",{proposal:p.seq})}>{p.mine?"Withdraw":"Reject"} #{p.seq}</button>
    </div>}
   </section>)}
   {c.registrar&&<details>
    <summary>Delegated proposal permissions · {c.grants?.length??0} active</summary>
    <p>One local option per grant. Officers cannot approve or delegate. Reissuing a grant replaces it and invalidates pending proposals using it.</p>
    <label>Officer<select value={target} onChange={e=>pick(e.target.value)}><option value="">Choose officer</option>
     {c.staff?.map(u=><option key={u.id} value={u.id}>{u.email}</option>)}</select></label>
    <label>Local option<select value={setting} onChange={e=>choose(e.target.value)}><option value="">Choose option</option>
     {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Duration in days<input type="number" min={1} max={90} value={days} onChange={e=>limit(Number(e.target.value))}/></label>
    <button className={s.primary} disabled={!valid||!target||!setting||!Number.isInteger(days)||days<1||days>90} onClick={()=>send("grant",{target,setting,days})}>Grant proposal access</button>
    {c.grants?.map(g=><div className={s.sample} key={g.target+g.setting}>
     <p>{email(g.target)} · {labels[g.setting]} · expires {at(g.expires)}</p>
     <button className={s.secondary} disabled={!valid} onClick={()=>send("revoke",{target:g.target,setting:g.setting})}>Revoke access</button>
    </div>)}
   </details>}
   <details><summary>Compare previous versions</summary>
    {[...c.revisions,{seq:0,settings:Object.fromEntries(Object.keys(labels).map(k=>[k,false])),at:""}].map(v=>{
     const diff=compare(c.settings,v.settings);
     return <div className={s.sample} key={v.seq}><b>#{v.seq} · {v.at?at(v.at):"Original defaults"}</b>
      {Object.keys(diff).length?<><Changes delta={diff} labels={labels}/>
       {c.registrar&&<button className={s.secondary} onClick={()=>{set(v.settings);select(v.seq);send("preview",{restore:v.seq})}}>Preview restoration of #{v.seq}</button>}</>:<p>Matches current settings.</p>}
     </div>;
    })}
   </details>
   {c.registrar&&<details><summary>Authority history · latest 100 actions</summary>
    {c.audit?.map(a=><div key={a.seq} className={s.sample}>
     <strong>#{a.seq} · {a.operation} {a.proposal?"#"+a.proposal:""} · {a.profile} · mapping {a.mapping}</strong>
     <small>{at(a.recorded_at)} · Actor {a.actor}</small><p>{a.reason}</p>
     {a.target&&<p>{email(a.target)} · {labels[a.setting!]??a.setting}</p>}
     {a.details.delta&&<Changes delta={a.details.delta} labels={labels}/>}
    </div>)}
   </details>}
  </fieldset>
 </>;
}

export function Configuration({action,open}:{action:ReviewAction;open:()=>void}){
 const [c,set]=useState<Access|null>(null),[impact,preview]=useState<Impact|null>(null);
 const [busy,lock]=useState(false),[note,say]=useState(""),[reload,refresh]=useState(0);
 const epoch=useRef(0);
 useEffect(()=>{
  async function load(){
   const token=++epoch.current;
   set(null);preview(null);lock(false);
   if(document.hidden)return;
   try{
    const r=await action("configuration",{command:"read"});
    if(token!==epoch.current)return;
    if(r.error||!r.data)throw Error();
    set(r.data as Access);
   }catch{if(token===epoch.current)say("Configuration unavailable. Refresh to check your permissions.")}
  }
  void load();document.addEventListener("visibilitychange",load);
  return ()=>{epoch.current++;document.removeEventListener("visibilitychange",load)};
 },[action,reload]);
 async function run(command:string,data:Record<string,unknown>){
  if(busy)return;
  const token=++epoch.current;
  lock(true);say("");preview(null);
  try{
   const r=await action("configuration",{command,data});
   if(token!==epoch.current)return;
   if(r.error||!r.data)throw Error();
   if(command==="preview")preview(r.data as Impact);
   else{say("Action recorded. Settings and permissions refreshed.");refresh(n=>n+1)}
  }catch{if(token===epoch.current){set(null);say("Could not confirm the action. Refresh and check history and permissions before retrying.")}}
  finally{if(token===epoch.current)lock(false)}
 }
 return <section className={s.card}>
  <div className={s.title}><h2>Authority configuration</h2>
   <button disabled={busy} className={s.link} onClick={()=>{say("");refresh(n=>n+1)}}>Refresh</button></div>
  <p>Preview only · No family requests or live workflow changes.</p>
  <p role="status">{busy?"Checking…":note||(!c?"Loading…":"")}</p>
  {c?.state==="unmapped"&&<p>A registrar must select a current preview default first. {c.registrar&&<button className={s.link} onClick={open}>Open Assurance</button>}</p>}
  {c?.state==="restricted"&&<p>You have no active proposal permissions for this profile.</p>}
  {c?.state==="ready"&&<Panel c={c} run={run} busy={busy} impact={impact} reset={()=>preview(null)}/>}
 </section>;
}
