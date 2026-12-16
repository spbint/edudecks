"use client";
import {useRef,useState} from "react";
import {supabase} from "@/lib/supabaseClient";
import type {Case} from "./queue";
import s from "./pairing.module.css";

type Preview={family:string;learner:string;registered:string;authority:string;status:"available"|"pending"|"verified"|"connected"|"unavailable"};
type Row={name:string;enrolment:string;proposal:string;status:"pending"|"verified"|"connected";expires?:string};
const status={pending:"Awaiting registrar",verified:"Awaiting guardian",connected:"Connected"};
const review="/authority-service/review#case=";

export function Propose({family,learner,rows}:{family:string;learner:string;rows:Case[]}){
 const [id,setId]=useState("");
 const [data,set]=useState<Preview>();
 const [busy,lock]=useState(false);
 const [message,say]=useState("");
 const active=useRef(false);
 const row=rows.find(r=>r.id===id);
 async function run(write:boolean){
  if(active.current||!row||!family||!learner)return;
  active.current=true;lock(true);say("");
  const args={p_enrolment:id,p_family:family,p_child:learner};
  try{
   if(write){
    if(data?.status!=="available")return;
    const res=await supabase.rpc("authority_propose_pairing",args);
    if(res.error||!res.data)throw Error();
    say("Request recorded. No evidence was sent.");
   }
   const result=await supabase.rpc("authority_pairing_preview",args);
   if(result.error||!result.data)throw Error();
   set(result.data);
  }catch{
   set(undefined);say("Unable to confirm the connection. Check the registered name and learner, then refresh the review before trying again.");
  }finally{active.current=false;lock(false)}
 }
 return <details className={s.panel}>
  <summary>Connect portfolio to an authority</summary>
  {!learner?<p>Select one learner in My Portfolio to begin.</p>:<>
   <p>Optional. You can also respond directly in Governance. Connecting a portfolio never sends its contents automatically.</p>
   <label>Authority registration<select value={row?id:""} disabled={busy} onChange={e=>{setId(e.target.value);set(undefined);say("")}}>
    <option value="">Choose a registration</option>
    {rows.map(r=><option key={r.id} value={r.id}>{r.authority} · {r.learner} · {r.id.slice(0,8)}</option>)}
   </select></label>
   {row&&!data&&<button type="button" disabled={busy} onClick={()=>void run(false)}>Check selected learner</button>}
   {row&&data&&<div>
    <p><strong>{data.family} · {data.learner}</strong></p>
    <p>Registration for {data.registered} with {data.authority}</p>
    {data.status==="available"?<form onSubmit={e=>{e.preventDefault();void run(true)}}>
     <label><input type="checkbox" required/> I confirm this is the same learner and request an independent check.</label>
     <button disabled={busy}>Request verification</button>
    </form>:data.status==="unavailable"?<p>This selection cannot be linked.</p>:<p>{status[data.status]}</p>}
    <a href={review+id}>View request and next steps</a>
   </div>}
   <p role="status">{busy?"Checking…":message}</p>
  </>}
 </details>
}

export function Registrar({org}:{org:string}){
 const [rows,set]=useState<Row[]>();
 const [busy,lock]=useState(false);
 const [message,say]=useState("");
 const active=useRef(false);
 async function run(row?:Row,reference?:string){
  if(active.current)return;
  active.current=true;lock(true);say("");
  try{
   if(row){
    const args={p_enrolment:row.enrolment,p_proposal:row.proposal};
    const result=reference?await supabase.rpc("authority_verify_pairing",{...args,p_reference:reference}):
     await supabase.rpc("authority_revoke_pairing",args);
    if(result.error)throw Error();
   }
   const result=await supabase.rpc("authority_pairing_queue",{p_authority:org});
   if(result.error||!Array.isArray(result.data))throw Error();
   set(result.data);
   if(row)say(reference?"Verified. The guardian must now confirm.":"Connection request closed. Existing submissions are retained.");
  }catch{set(undefined);say("Status unconfirmed. Refresh before taking further action.")}
  finally{active.current=false;lock(false)}
 }
 return <section className={s.panel}>
  <h3>Portfolio connections</h3>
  <button type="button" disabled={busy} onClick={()=>void run()}>{rows?"Refresh connections":"View connection requests"}</button>
  <p role="status">{busy?"Checking…":message}</p>
  {rows?.length===0&&<p>No current connections or requests.</p>}
  {rows?.map(r=><article key={r.proposal+"-"+r.status}>
   <strong>{r.name} · {status[r.status]}</strong>
   <p>Registration {r.enrolment.slice(0,8)}{r.expires&&" · Expires "+new Date(r.expires).toLocaleString("en-AU")}</p>
   {r.status==="pending"&&<form onSubmit={e=>{
    e.preventDefault();
    const reference=String(new FormData(e.currentTarget).get("reference")??"").trim();
    if(reference)void run(r,reference);
   }}>
    <p>Check the guardian and learner against the independent registration record. Match the request reference with the guardian through an approved channel.</p>
    <p>Request reference <strong>{r.proposal}</strong></p>
    <label>Verification record reference<input name="reference" required maxLength={120} pattern=".*\S.*" placeholder="Case reference only"/></label>
    <label><input type="checkbox" required/> I verified the relationship and matched this request.</label>
    <button disabled={busy}>Verify request</button>
   </form>}
   <details><summary>{r.status==="connected"?"Disconnect":"Decline request"}</summary>
    <p>Future imports will be blocked. Previous submissions stay on file.</p>
    <button type="button" disabled={busy} onClick={()=>void run(r)}>Confirm for {r.name}</button>
   </details>
  </article>)}
 </section>
}
