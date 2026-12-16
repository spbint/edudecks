"use client";
import {useRef, useState} from "react";
import {supabase} from "@/lib/supabaseClient";
import s from "./review.module.css";

type Row = {seq:number;activity:string;actor_role:string|null;at_time:string;revision:number|null};
const labels:Record<string,string>={
  access_read:"Review data retrieved", access_files:"Submission files requested",
  access_image:"Submission image requested", access_receipt:"Receipt requested",
  access_audit:"Activity log opened", connection_proposed:"Connection requested",
  connection_verified:"Registration verified", connection_confirmed:"Guardian confirmed",
  connection_withdrawn:"Request withdrawn", connection_declined:"Request declined",
  connection_expired:"Request expired", connection_disconnected:"Portfolio disconnected",
  "connection_membership ended":"Membership ended", request:"Evidence requested",
  submit:"Evidence submitted", reply:"Guardian replied", record:"Outcome recorded",
  question:"Officer asked a question", recovery_hold:"Recovery hold applied"
};

export function Audit({id,name}:{id:string;name:string}){
 return <CaseAudit key={id} id={id} name={name}/>;
}
function CaseAudit({id,name}:{id:string;name:string}){
 const [rows,setRows]=useState<Row[]>();
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const guard=useRef(false);
 const epoch=useRef(0);
 async function load(before?:number){
  if(guard.current)return;
  const token=++epoch.current;
  guard.current=true;setBusy(true);setMessage("");
  try{
   const {data,error}=await supabase.rpc("authority_review_audit",{p_enrolment_id:id,p_before:before??null});
   if(token!==epoch.current)return;
   if(error||!Array.isArray(data))throw Error();
   setRows(data);
  }catch{if(token!==epoch.current)return;setRows(undefined);setMessage("Access unavailable. Check registrar permissions and refresh.")}
  finally{if(token===epoch.current){guard.current=false;setBusy(false)}}
 }
 return <details onToggle={e=>{if(!e.currentTarget.open){++epoch.current;guard.current=false;setBusy(false);setRows(undefined);setMessage("")}}}>
  <summary>Audit trail · {name}</summary>
  <p>Includes automatic refreshes. A request does not prove someone viewed or saved a file.</p>
  <button type="button" className={s.secondary} disabled={busy} onClick={()=>void load()}>{rows?"Latest activity":"Load activity"}</button>
  <p role="status">{busy?"Checking activity…":message}</p>
  {rows?.length===0&&<p>No entries on this page.</p>}
  {rows?.map(row=><article key={row.seq} className={s.sample}>
   <strong>{labels[row.activity]??"Review activity"}</strong>
   <small>{row.actor_role&&row.actor_role+" · "}{new Date(row.at_time).toLocaleString("en-AU")}{row.revision!==null&&" · Revision "+row.revision}</small>
  </article>)}
  {rows?.length===50&&<button type="button" className={s.link} disabled={busy} onClick={()=>void load(rows[49].seq)}>Earlier activity</button>}
 </details>
}
