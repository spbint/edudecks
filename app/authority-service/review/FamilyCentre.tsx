"use client";
import {useState,useEffect} from "react";
import type {Destination,FamilyCase,FamilyData} from "../family";
import {agenda} from "../planner";
import {status,dateLabel} from "../registration";
import type {ReviewAction} from "../workspace";
import c from "./planner.module.css";

type Navigate=(to:Destination,id:string)=>void;
const channels=[["all","All"],["messages","Messages"],["registrations","Registration"],["queue","Evidence"]];
export function Notifications({data,navigate}:{data:FamilyData;navigate:Navigate}){
 const [filter,show]=useState("all");
 if(data.role!=="guardian")return null;
 const rows=agenda(data);
 const visible=rows.filter(x=>filter==="all"||filter===x.to);
 return <details className={c.panel}>
  <summary style={{padding:16,cursor:"pointer",fontWeight:700}}>Family notification centre · {rows.length} open actions across all learners</summary>
  <div className={c.tabs} role="group" aria-label="Notification category">
   {channels.map(([key,name])=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>show(key)}>{name} ({rows.filter(x=>key==="all"||key===x.to).length})</button>)}
  </div>
  <div className={c.body}>
   <p role="status">{visible.length?visible.length+" actions shown in deadline order.":"No open actions in this category."} Opening a message leaves it unacknowledged until you confirm receipt.</p>
   {visible.map((x,i)=><button className={c.item} key={x.id+i} type="button" onClick={()=>navigate(x.to,x.id)}>
    <span className={x.rank===0?c.late:c.date}><b>{x.rank===0?"Overdue":x.rank===1?"Today":x.expiry?"Expiry":x.date?"Due":"No deadline"}</b>{x.date&&dateLabel(x.date)}</span>
    <span><strong>{x.label}</strong><small>{x.name} · {x.authority} · {x.id.slice(0,8)}</small></span><span aria-hidden="true">→</span>
   </button>)}
  </div>
 </details>;
}

type Check={id:string;linked:boolean;rows:{label:string;met:boolean}[];version:number};
export function Journey({item,today,navigate,action}:{item:FamilyCase;today:string;navigate:Navigate;action:ReviewAction}){
 const {file:f}=item;
 const [result,set]=useState<Check>();
 const [busy,lock]=useState(false),[failed,fail]=useState(false);
 useEffect(()=>{
  if(!result)return;
  const timeout=window.setTimeout(()=>set(undefined),60000);
  return ()=>window.clearTimeout(timeout);
 },[result]);
 const paused=f.phase==="closed"||f.phase==="suspended";
 const step=paused?"Check the decision history before taking further action.":f.invited?"Guardian · Accept the invitation using the invited email address.":f.intervention==="intervene"?"Guardian · Respond to the authority’s request.":f.intervention==="respond"?"Authority · Review your response.":f.pending?"Authority · Review the "+(f.pending==="renew"?"renewal.":"application."):!f.version?"Guardian · Prepare your first application.":f.check_due?"Registrar · Check registration conditions.":f.expiry&&f.expiry<=today?"Guardian · Check renewal arrangements with the authority.":"Guardian · Check the latest decision and upcoming dates.";
 const go=(to:Destination)=>navigate(to,f.id);
 async function check(){
  if(busy)return;
  lock(true);fail(false);set(undefined);
  try{
   const r=await action("family-check",{id:f.id});
   const x=r.data as Check;
   if(r.error||x?.id!==f.id||typeof x.linked!=="boolean"||!Array.isArray(x.rows)||!Number.isInteger(x.version))throw Error();
   set(x);
  }catch{fail(true)}finally{lock(false)}
 }
 return <section className={c.panel} aria-label={"Getting started for "+f.name}>
  <div className={c.head}><div><small>GUARDIAN · {f.authority}</small><h2>{f.name} · Registration progress</h2><p>{status(f,today)}{f.expiry?" · Expiry "+dateLabel(f.expiry):""}</p></div></div>
  <div className={c.body}>
   <h3>Who acts next?</h3><p>{step}</p>
   <button className={c.prepare} type="button" onClick={()=>go("registrations")}>{f.version?"Review registration history":"Open application"}</button>
   <h3>Connect your learner and check evidence</h3>
   <p>Check the learner and authority before sharing. A connection lets you choose Homeschool observations. Checking the link shares nothing. Results clear after one minute.</p>
   <button className={c.prepare} type="button" disabled={busy} onClick={check}>{busy?"Checking…":result?"Check again":"Check connection and evidence"}</button>
   {failed&&<p role="alert">Could not verify this record. Refresh your dashboard before continuing.</p>}
   <div role="status">{result&&<>
    <p>{result.linked?"Verified Homeschool connection.":"No confirmed connection. Open the evidence record and review the proposed learner. If the details differ or no proposal appears, contact your officer."}</p>
    <strong>Submitted evidence · Revision {result.version}</strong>
    {result.rows.length?<><p>{result.rows.filter(x=>x.met).length} of {result.rows.length} checklist items included</p>
     <ul>{result.rows.map(x=><li key={x.label}>{x.met?"Included":"Outstanding"} · {x.label}</li>)}</ul>
     <p>Private drafts are excluded. Check attachments manually. Your officer decides whether the evidence is sufficient.</p></>:<p>No structured checklist in this review. Read the latest request for instructions.</p>}
   </>}</div>
   {result&&<div className={c.tabs}>
    <button type="button" onClick={()=>go("queue")}>{result.linked?"Review request":"Review connection"}</button>
    {result.linked&&<button type="button" onClick={()=>go("mapping")}>Prepare portfolio</button>}
    <button type="button" onClick={()=>go("messages")}>Contact officer</button>
   </div>}
  </div>
 </section>;
}
