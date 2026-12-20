"use client";
import {useState} from "react";
import {requestDefaults,type Framework,type Policy} from "../framework";
import type {ReviewAction} from "../workspace";
import s from "./review.module.css";
import a from "./framework.module.css";

const empty:Policy={name:"",registration:"",focus:"",cycle:"term",days:21,evidence:"",criteria:"",sufficient:"",visit:""};
const example:Policy={name:"Fictional primary review",registration:"Confirm the guardian’s identity, learner reference and current learning plan.",focus:"Numeracy",cycle:"term",days:21,evidence:"Share two dated examples showing how the learner solved a place value problem.",criteria:"The learner partitions a number and explains the value of each digit.",sufficient:"Continue with the agreed learning plan",visit:"Discuss place value strategies with the family"};
export function FrameworkPanel({name,versions,save,action}:{name:string;versions:Framework[];save:(v:Framework[])=>void;action:ReviewAction}){
 const latest=versions[0],version=latest?.revision??0;
 const [draft,set]=useState(latest?.policy??empty);
 const [busy,lock]=useState(false),[note,say]=useState("");
 const [preview,show]=useState<Policy|null>(null);
 const [days,setDays]=useState(String(draft.days));
 function edit(p:Policy){set(p);setDays(String(p.days));show(null);say("")}
 async function change(command:"publish"|"retire"){
   if(busy||!window.confirm((command==="retire"?"Retire the current framework":"Publish version "+(version+1))+" for "+name+"? Existing enrolments, requests and schedules will stay unchanged."))return;
   lock(true);say("");
   try{
    const r=await action(command,{version,policy:command==="publish"?preview:null});
    if(r.error||!Array.isArray(r.data)||r.data[0]?.revision!==version+1)throw Error();
    save(r.data);show(null);
    say(command==="retire"?"Framework retired. New enrolments no longer require this check.":"Version "+(version+1)+" published for "+name+".");
   }catch{say("Publication could not be confirmed. Reload the page and check the latest version before retrying.")}
   finally{lock(false)}
 }
 function field(key:Exclude<keyof Policy,"days"|"cycle">,label:string,max:number,placeholder:string){
   const props={value:draft[key],required:true,maxLength:max,placeholder,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>set({...draft,[key]:e.target.value})};
   return <label>{label}{max>100?<textarea {...props} rows={3}/>:<input {...props}/>}</label>
 }
 return <>
 <div className={s.title}><div><h1>Compliance framework</h1><p>{name}</p></div>
   <strong className={s.pill}>{latest?.policy?"Active · v"+version:"No active framework"}</strong></div>
 <div className={s.columns}><section className={s.card}>
 {note&&<p role="status" className={s.note}>{note}</p>}
 {preview?<><h2>Review version {version+1}</h2>
   <div className={a.preview}><h3>Staff registration check</h3><p>{preview.registration}</p>
   <h3>Reporting defaults</h3><p>{preview.cycle==="term"?"School terms":"Annual"} · {preview.days} days to respond</p>
   <h3>Family request · {preview.focus}</h3><p>{requestDefaults({policy:preview,revision:version+1,published_at:""})?.prompt}</p></div>
   <div className={s.actions}><button className={s.secondary} disabled={busy} onClick={()=>show(null)}>Edit draft</button>
   <button className={s.primary} disabled={busy} onClick={()=>void change("publish")}>Publish framework</button></div></>:
 <form onSubmit={e=>{
   e.preventDefault();
   const values=Object.fromEntries(Object.entries(draft).map(([k,v])=>[k,typeof v==="string"?v.trim().replace(/[\r\n\t]+/g," "):v])) as Policy;
   if(Object.values(values).includes("")||values.sufficient.toLowerCase()===values.visit.toLowerCase()){say("Complete every field and use distinct outcome descriptions.");return}
   say("");show({...values,days:Number(days)});
 }}>
 <h2>{latest?.policy?"Prepare a new version":"Configure a framework"}</h2>
 <p>Use fictional policy wording only. Leave out personal information.</p>
 <fieldset disabled={busy}>
 {field("name","Framework name",60,"Jurisdiction and programme")}
 {field("registration","Registration requirements · staff only",600,"What must staff verify before opening an enrolment?")}
 <div className={a.pair}><label>Reporting interval<select value={draft.cycle} onChange={e=>set({...draft,cycle:e.target.value==="year"?"year":"term"})}><option value="term">School terms</option><option value="year">Annual</option></select></label>
 <label>Days to respond<input type="number" required min={1} max={365} value={days} onChange={e=>setDays(e.target.value)}/></label></div>
 <h3>Shared with families when applied</h3>
 {field("focus","Review focus",80,"Learning area")}
 {field("evidence","Evidence expectations",220,"Which examples should the family provide?")}
 {field("criteria","Assessment criteria",160,"What will the officer look for?")}
 {field("sufficient","If evidence is sufficient",60,"Outcome and next step")}
 {field("visit","If a visit is needed",60,"What should be discussed?")}
 <button className={s.primary}>Preview version {version+1}</button>
 </fieldset></form>}
 </section><aside className={s.stack}>
 <section className={s.card}><h2>How this applies</h2>
 <p>Staff must confirm the current registration requirements for each new enrolment. Officers choose when to apply the review defaults and confirm dates before scheduling.</p>
 <p>Officers decide each finding. A review does not automatically grant or cancel registration.</p>
 {!preview&&<button className={s.link} onClick={()=>{if(window.confirm("Replace this draft with a fictional example?"))edit(example)}}>Load fictional example</button>}</section>
 <section className={s.card}><h2>Version history</h2>
 {!versions.length&&<p>No versions published.</p>}
 {versions.map(v=><details key={v.revision}><summary>v{v.revision} · {v.policy?.name??"Retired"}</summary>
 <small>{new Date(v.published_at).toLocaleString("en-AU")}</small>
 {v.policy&&<div className={a.preview}><p>{v.policy.registration}</p><p>{v.policy.focus} · {v.policy.cycle==="year"?"Annual":"School terms"} · {v.policy.days} days</p>
 <p>{requestDefaults(v)?.prompt}</p><button className={s.link} disabled={busy} onClick={()=>edit(v.policy!)}>Copy into draft</button></div>}</details>)}
 {versions.length===25&&<small>Showing the latest 25 versions.</small>}
 {latest?.policy&&<button className={s.link} disabled={busy} onClick={()=>void change("retire")}>Retire current framework</button>}
 </section></aside></div></>
}
