import {useRef,useState} from "react";
import {supabase} from "@/lib/supabaseClient";
import s from "./review.module.css";

type Options={linked:boolean;candidate?:{id:string;family:string;label:string};families:{id:string;name:string}[]};
export function Connection({id,name}:{id:string;name:string}){
 const [options,setOptions]=useState<Options>();
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 const parts=name.trim().split(/\s+/);
 async function run(form?:FormData){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError("");
  try{
   const args={p_enrolment_id:id};
   if(form){
    const params=options?.candidate?{p_mode:"connect",p_child:options.candidate.id}:
     {p_mode:"create",p_family:form.get("family"),p_first:form.get("first"),p_surname:form.get("surname")};
    const write=await supabase.rpc("authority_review_connection",{...args,...params});
    if(write.error)throw write.error;
   }
   const result=await supabase.rpc("authority_review_connection",args);
   if(result.error||!result.data)throw Error();
   setOptions(result.data as Options);
  }catch{
   setOptions(undefined);setError("Connection unconfirmed. Check My Profile for a duplicate or missing surname, then check again.");
  }finally{lock.current=false;setBusy(false)}
 }
 const match=options?.candidate;
 return <section className={s.card}>
  <h2>Connect to MyLearna Homeschool</h2>
  <p>Link {name} to a family profile. The officer only sees evidence you choose to submit.</p>
  {error&&<p role="alert">{error}</p>}
  {!options?<button type="button" disabled={busy} className={s.secondary} onClick={()=>void run()}>{busy?"Checking…":"Check for a matching learner"}</button>:
   options.linked?<p role="status">{match?"Connected to "+match.label+" · "+match.family:"Connection needs checking. Review the name and your family access in My Profile."}</p>:
   !options.families.length?<p>Set up your family in Homeschool first.</p>:
   <form onSubmit={e=>{e.preventDefault();void run(new FormData(e.currentTarget))}}>
    {match?<p>Matching profile · <strong>{match.label}</strong> · {match.family}</p>:<>
     <p>No unique match. If the learner already exists, check their surname in My Profile before creating a profile.</p>
     <label>Family<select required name="family" defaultValue=""><option value="">Choose family</option>{options.families.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
     <label>First name<input required maxLength={80} name="first" defaultValue={parts.length>1?parts.slice(0,-1).join(" "):name}/></label>
     <label>Surname<input required maxLength={80} name="surname" defaultValue={parts.length>1?parts[parts.length-1]:""}/></label>
     <small>Both names together must match the authority registration.</small>
    </>}
    <label className={s.check}><input type="checkbox" required/>I am the guardian and confirm this is the same learner and the correct family.</label>
    <button disabled={busy} className={s.primary}>{match?"Connect existing learner":"Create and connect learner"}</button>
   </form>}
  <div className={s.actions}><a href="/my-profile" target="_blank" rel="noopener noreferrer">My Profile ↗</a>
   {options&&<button className={s.link} type="button" disabled={busy} onClick={()=>void run()}>Check again</button>}
   {options?.linked&&match&&<a href="/my-portfolio">Open My Portfolio</a>}</div>
 </section>
}
