import {useRef,useState} from "react";
import {supabase} from "@/lib/supabaseClient";
import s from "./review.module.css";

type Options={request?:{id:string;expires:string;status:string};linked:boolean;candidate?:{id:string;family:string;familyId:string;proposal:string;label:string}};
export function Connection({id,name}:{id:string;name:string}){
 const [options,setOptions]=useState<Options>();
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);

 async function run(mode:"inspect"|"connect"|"revoke"="inspect"){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError("");
  try{
   const args={p_enrolment_id:id};
   if(mode!=="inspect"){
    const match=options?.candidate;
    if(mode==="revoke"){
     const proposal=match?.proposal??options?.request?.id;
     if(!proposal)throw Error();
     const write=await supabase.rpc("authority_revoke_pairing",{p_enrolment:id,p_proposal:proposal});
     if(write.error)throw write.error;
    }else{
    if(!match?.familyId||!match.id||!match.proposal)throw Error();
    const params={p_mode:"connect",p_proposal:match.proposal,p_child:match.id,p_family:match.familyId};
    const write=await supabase.rpc("authority_review_connection",{...args,...params});
    if(write.error)throw write.error;
    }
   }
   const result=await supabase.rpc("authority_review_connection",args);
   if(result.error||!result.data)throw Error();
   setOptions(result.data as Options);
  }catch{
   setOptions(undefined);setError("Connection unconfirmed. Check your access and try again.");
  }finally{lock.current=false;setBusy(false)}
 }
 const match=options?.candidate;
 const request=options?.request;
 return <section className={s.card}>
  <h2>Connect to MyLearna Homeschool</h2>
  <p>Only a verified family and learner can be connected to {name}. The officer only sees evidence you choose to submit.</p>
  {error&&<p role="alert">{error}</p>}
  {!options?<button type="button" disabled={busy} className={s.secondary} onClick={()=>void run()}>{busy?"Checking…":"Check verified connection"}</button>:
   !match?.familyId||!match.id||!match.proposal?<>
    {request&&["pending","verified"].includes(request.status)?<>
     <p role="status">{request.status==="pending"?"Awaiting registrar verification.":"Check your access before confirming."} Expires {new Date(request.expires).toLocaleString("en-AU")}.</p>
     <p>Quote this request reference through your authority’s approved channel. Never share a sign-in code.</p>
     <strong>{request.id}</strong>
     <button type="button" className={s.secondary} disabled={busy} onClick={()=>void run("revoke")}>Withdraw request</button>
    </>:<><p role="status">No verified connection. You can respond with a new example here.</p>
     {request&&<p>Last connection status · {request.status}</p>}
     <a href="/my-portfolio">Choose a learner in My Portfolio to request verification</a></>}
   </>:
   options.linked?<><p role="status">Connected to {match.label} · {match.family}</p>
    <details><summary>Disconnect portfolio</summary>
     <p>This stops future imports. The authority keeps copies already submitted. Reconnecting requires new verification.</p>
     <button type="button" className={s.secondary} disabled={busy} onClick={()=>void run("revoke")}>Confirm disconnection</button>
    </details></>:
   <form onSubmit={e=>{e.preventDefault();void run("connect")}}>
    {request&&<p>Confirm by {new Date(request.expires).toLocaleString("en-AU")}</p>}
    <p>Verified profile for {name} · <strong>{match.label}</strong> · {match.family}</p>
    <label className={s.check}><input type="checkbox" required/>I confirm this is the correct family and learner.</label>
    <button disabled={busy} className={s.primary}>Connect existing learner</button>
    <button type="button" disabled={busy} className={s.link} onClick={()=>void run("revoke")}>Withdraw request</button>
   </form>}
  <div className={s.actions}><a href="/my-profile" target="_blank" rel="noopener noreferrer">My Profile ↗</a>
   {options&&<button className={s.link} type="button" disabled={busy} onClick={()=>void run()}>Check again</button>}
   {options?.linked&&match?.familyId&&<a href="/my-portfolio">Open My Portfolio</a>}</div>
 </section>
}
