import {useRef,useState} from "react";
import {supabase} from "@/lib/supabaseClient";
import s from "./review.module.css";

type Options={linked:boolean;candidate?:{id:string;family:string;familyId:string;label:string}};
export function Connection({id,name}:{id:string;name:string}){
 const [options,setOptions]=useState<Options>();
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);

 async function run(confirm=false){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError("");
  try{
   const args={p_enrolment_id:id};
   if(confirm){
    const match=options?.candidate;
    if(!match?.familyId||!match.id)throw Error();
    const params={p_mode:"connect",p_child:match.id,p_family:match.familyId};
    const write=await supabase.rpc("authority_review_connection",{...args,...params});
    if(write.error)throw write.error;
   }
   const result=await supabase.rpc("authority_review_connection",args);
   if(result.error||!result.data)throw Error();
   setOptions(result.data as Options);
  }catch{
   setOptions(undefined);setError("Connection unconfirmed. Check your access and try again.");
  }finally{lock.current=false;setBusy(false)}
 }
 const match=options?.candidate;
 return <section className={s.card}>
  <h2>Connect to MyLearna Homeschool</h2>
  <p>Only a verified family and learner can be connected to {name}. The officer only sees evidence you choose to submit.</p>
  {error&&<p role="alert">{error}</p>}
  {!options?<button type="button" disabled={busy} className={s.secondary} onClick={()=>void run()}>{busy?"Checking…":"Check verified connection"}</button>:
   !match?.familyId||!match.id?<p role="status">No verified connection. You can respond with a new example here. Contact your authority if you need to use a Homeschool portfolio.</p>:
   options.linked?<p role="status">Connected to {match.label} · {match.family}</p>:
   <form onSubmit={e=>{e.preventDefault();void run(true)}}>
    <p>Verified profile · <strong>{match.label}</strong> · {match.family}</p>
    <label className={s.check}><input type="checkbox" required/>I confirm this is the correct family and learner.</label>
    <button disabled={busy} className={s.primary}>Connect existing learner</button>
   </form>}
  <div className={s.actions}><a href="/my-profile" target="_blank" rel="noopener noreferrer">My Profile ↗</a>
   {options&&<button className={s.link} type="button" disabled={busy} onClick={()=>void run()}>Check again</button>}
   {options?.linked&&match?.familyId&&<a href="/my-portfolio">Open My Portfolio</a>}</div>
 </section>
}
