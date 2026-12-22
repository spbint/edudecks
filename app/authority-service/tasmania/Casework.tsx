"use client";
import {pilotStatus,type PilotStatus} from "../reporting";
import {useState,useEffect,useRef,type ReactNode,type FormEvent} from "react";
import s from "../review/demo/demo.module.css";
import a from "./cases.module.css";

type Item=PilotStatus & {id:string;authority:string;role:string;label:string};
type Snapshot={stamp:string|null;savedAt:string|null;values?:Details|null};
type Details=Record<string,string>;
type Entry={seq:number;version:number;role:string;at:string;action:string;details:Details};
type FileData=PilotStatus & {id:string;revision:number;role:string;version:number;actions:string[];history:Entry[];provisional:boolean;expiry:string|null;opens:string;closes:string};
type Run=(id:string|null,action:string,expected:number|null,details:Details)=>Promise<{data:unknown;error:string|null}>;
const role:Details={registrar:"Registrar",family:"Family",council:"THEAC reviewer",officer:"Registration officer"};
const labels:Details={apply:"Submit application",revise:"Submit revised program",late:"Accept late application",refer:"Refer to THEAC",
 preAdvice:"Provide preliminary advice",direct:"Proceed to full assessment",provisional:"Issue provisional approval",revoke:"Revoke provisional approval",
 report:"Submit report to registrar and THEAC",advice:"Provide final advice",request:"Request an amendment",
 approve:"Approve program",conditional:"Approve with conditions",refuse:"Refuse with reasons",draft:"Revise notice supplement",
 release:"Release notice to pilot inbox",register:"Record approval in pilot register"};
const program=["educators","period","background","program"];
const fields:Record<string,string[]>={apply:program,revise:program,late:["reasons"],refer:["request"],preAdvice:["advice"],direct:["reasons"],
 provisional:["reasons","conditions"],revoke:["reasons"],report:["visit","assessment","other","recommendation"],advice:["advice"],
 request:["request"],approve:["reasons"],conditional:["reasons","conditions"],refuse:["reasons"],draft:["supplement"],release:[],register:[]};
const names:Details={educators:"All fictional home educators and their responsibilities",period:"Proposed one-year period",
 background:"Prior learning summary and application context",program:"Proposed home education program",reasons:"Reasons and assessment against the applicable standards",
 request:"Written request and reasons",visit:"Visit summary",assessment:"Findings against Schedule 1, including pathways from age 13",
 other:"Other relevant information, or none",recommendation:"Recommendation on approval, amendments and conditions",
 advice:"Council advice on this program version and any proposed conditions",conditions:"Conditions, or none for unconditional provisional approval",
 supplement:"Replacement supplementary wording",notice:"Notice",template:"Notice template",status:"Delivery",learner:"Learner",decision:"Outcome"};
const outcomes:Details={approve:"Approved",conditional:"Approved with conditions",refuse:"Refused",provisional:"Provisionally approved",revoke:"Provisional approval revoked",request:"Amendment requested"};
function handover(file:FileData){
 const last=file.history.at(-1);
 const stage=file.history.filter(e=>e.action!=="revoke").at(-1);
 if(file.role==="family"){
  if(last?.action==="release")return (outcomes[last.details.decision]??"Decision issued")+". Open the latest notice in your pilot inbox for the reasons and any conditions.";
  if(file.actions.includes("revise"))return "Amendment requested. Read the request below and update your existing program.";
  if(file.actions.includes("apply"))return "Submit the proposed program and a summary of prior learning.";
  if(!last)return "The application window has not opened yet.";
  if(last.action==="revoke")return "Provisional approval was revoked. Assessment continues. See your pilot inbox.";
  return "Program received. Assessment is in progress. Check your pilot inbox for updates.";
 }
 if(file.role==="council")return "Review this version before submitting advice. The referral will then leave your queue.";
 if(file.role==="officer"&&file.actions.includes("report"))return "Review the current program and record your visit. Submitting sends the report to the registrar and THEAC reviewer.";
 if(file.actions.includes("release"))return "The decision is recorded. Check the draft before releasing it to the family.";
 if(file.actions.includes("register"))return "Notice released. Record the approval in the pilot register.";
 switch(stage?.action){
  case "register":return "Approval recorded in the pilot register. No further action is due.";
  case "release":return "Notice released to the family’s pilot inbox.";
  case "report":case "refer":return "Waiting for THEAC advice on this program version.";
  case "request":return "Waiting for the family to submit a revised program.";
  case "direct":case "provisional":case "revise":return "Waiting for the assigned officer’s report.";
  case undefined:return "Waiting for the family’s application.";
  default:return file.actions.length?"Review the latest entry and select the next action.":"Waiting for the registrar to review the case.";
 }
}
function confirmation(op:string){
 if(["apply","revise"].includes(op))return "I have checked this fictional program and am ready to submit it.";
 if(op==="release")return "I have checked the notice and am ready to share it with the fictional family.";
 if(op==="report")return "I have checked the report for both the registrar and the THEAC reviewer.";
 if(["approve","conditional","refuse","request"].includes(op))return "I have considered the current program, officer report and council advice.";
 return "I have checked this fictional action and the relevant history.";
}
function wording(e:Entry){
 const d=e.details;
 return [d.template?"FICTIONAL PILOT · NO LEGAL EFFECT · "+d.template:"",
  "#"+e.seq+" · "+role[e.role]+" · "+labels[e.action]+" · Program v"+e.version,
  new Date(e.at).toLocaleString("en-AU",{timeZone:"Australia/Hobart"})+" Hobart",
  ...Object.entries(d).map(([k,v])=>(names[k]??k)+" — "+(k==="decision"?outcomes[v]??v:v)),
  ["conditional","refuse"].includes(d.decision)?"Review information · Verify section 79, Tribunal instructions and applicable time limits before any operational use.":""].filter(Boolean).join("\n");
}
export default function Casework({run,initial,children}:{run:Run;initial:Item[]|null;children?:ReactNode}){
 const [items,list]=useState(initial);
 const [file,set]=useState<FileData|null>(null);
 const [op,choose]=useState("");
 const [preview,showPreview]=useState<Details|null>(null);
 const [problem,warn]=useState("");
 const shared=op==="refer"||op==="report";
 const previewHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(preview)previewHeading.current?.focus()},[preview]);
 const [message,note]=useState(initial?"":"Unable to check access. Refresh to try again.");
 const [busy,lock]=useState(false);
 const epoch=useRef(0);
 const [snapshot,sync]=useState<Snapshot|null>(null);
 const [formKey,reset]=useState(0);
 const [changed,dirty]=useState(false);
 const programForm=file?.role==="family"&&(op==="apply"||op==="revise");
 // Keep unsaved edits only in the actor-keyed tab. Never restore consent.
 const [restored,restore]=useState<Details>({});
 const draft=useRef<{id:string;revision:number;stamp:string|null;action:string;values:Details}|null>(null);
 const active=items?.find(i=>i.id===file?.id);
 useEffect(()=>{
  const clear=(event:Event)=>{if(event.type==="pagehide"||document.hidden){if(event.type==="pagehide")draft.current=null;epoch.current++;showPreview(null);warn("");list(null);set(null);restore({});sync(null);dirty(false);choose("");lock(false);note("Refresh the queue and reopen your case to check access again.")}};
  document.addEventListener("visibilitychange",clear);
  window.addEventListener("pagehide",clear);
  return ()=>{epoch.current++;document.removeEventListener("visibilitychange",clear);window.removeEventListener("pagehide",clear)};
 },[]);
 async function load(id:string|null=null,action=id?"read":"list",payload:Details={}){
  const token=++epoch.current;
  lock(true);note("");showPreview(null);warn("");
  const writing=!["read","list"].includes(action);
  try{
   const editing=action==="family:save"||action==="family:discard";
   const result=await run(id,action,file?.revision??null,payload);
   if(token!==epoch.current)return;
   if(writing&&!result.error)draft.current=null;
   if(editing&&!result.error){
    dirty(false);reset(k=>k+1);
    if(action==="family:save"){
     const {operation,stamp,...values}=payload;
     void operation;void stamp;
     restore(values);sync(result.data as Snapshot);
     note("Draft saved privately. Nothing was submitted.");
    }else{
     restore({});sync(null);note("Draft discarded.");
    }
    return;
   }
   if(result.error==="22023"&&writing){note("Check every required field and shorten long entries.");return}
   if(result.error)throw Error(result.error);
   choose("");set(null);restore({});sync(null);dirty(false);
   if(action==="read"){
    const next=result.data as FileData;
    const operation=next.role==="family"&&next.actions.find(v=>v==="apply"||v==="revise");
    let remote:Snapshot|null=null;
    if(operation){
     const read=await run(next.id,"family:read",next.revision,{operation});
     if(token!==epoch.current)return;
     if(read.error||!read.data)throw Error(read.error??"Unavailable");
     remote=read.data as Snapshot;
     if(remote.stamp&&remote.values){
      sync(remote);restore(remote.values);choose(operation);note("Saved draft reopened. Review all fields before submitting.");
     }
    }
    const saved=draft.current;
    if(saved&&next.id===saved.id&&next.id===id&&next.role==="family"&&
       next.revision===saved.revision&&next.actions.includes(saved.action)&&saved.stamp===(remote?.stamp??null)){
     restore(saved.values);dirty(true);choose(saved.action);
     note("Unsubmitted text restored. Review it and confirm again before saving.");
    }else if(saved){
     draft.current=null;
     note("Unsaved edits cleared because the case, access or saved version changed.");
    }
    set(next);return
   }
   const refreshed=writing?await run(null,"list",null,{}):result;
   if(token!==epoch.current)return;
   const queue=refreshed.data as {items?:Item[];mfa?:boolean}|null;
   if(queue?.mfa){draft.current=null;location.reload();return}
   if(!queue?.items)throw Error();
   const saved=draft.current;
   if(saved&&!queue.items.some(i=>i.id===saved.id&&i.role==="family"))draft.current=null;
   list(queue.items);
   if(writing){
    note("Saved to the fictional pilot. No external message was sent.");
    if(queue.items.some(i=>i.id===id)){
     const next=await run(id,"read",null,{});
     if(token===epoch.current&&!next.error)set(next.data as FileData);
    }
   }
  }catch(err){
   if(token!==epoch.current)return;
   draft.current=null;
   list(null);set(null);restore({});sync(null);dirty(false);choose("");
   note(err instanceof Error&&err.message==="PT409"?"The case or private draft changed. Refresh the queue and reopen the latest version. Nothing was overwritten.":"Access or connection changed. Refresh and check the history before retrying.");
  }finally{if(token===epoch.current)lock(false)}
 }
 function valuesFor(form:HTMLFormElement){
  const values=new FormData(form);
  return Object.fromEntries(fields[op].map(k=>[k,String(values.get(k)??"")]));
 }
 function edit(mode:"save"|"discard",form:HTMLFormElement){
  if(!file||busy||!programForm)return;
  if(mode==="discard"&&!window.confirm("Discard the saved draft and unsaved edits?"))return;
  void load(file.id,"family:"+mode,{operation:op,stamp:snapshot?.stamp??"",...(mode==="save"?valuesFor(form):{})});
 }
 function submit(ev:FormEvent<HTMLFormElement>){
  ev.preventDefault();
  if(!file||busy||!op)return;
  const values=new FormData(ev.currentTarget);
  const body=Object.fromEntries(fields[op].map(k=>[k,String(values.get(k)??"").trim()]));
  if(shared){
   const missing=fields[op].find(k=>!body[k]);
   if(missing){warn("Complete the field “"+names[missing]+"” before sharing.");ev.currentTarget.querySelector<HTMLTextAreaElement>('[name="'+missing+'"]')?.focus();return}
   if(!preview||fields[op].some(k=>preview[k]!==body[k])){
    warn("");showPreview(body);return
   }
  }
  if(programForm)void load(file.id,"family:submit",{operation:op,stamp:snapshot?.stamp??"",...body});
  else void load(file.id,op,body);
 }
 return <main className={s.page}>
  <header><strong>MyLearna <span>Governance</span></strong><div className={s.links}><a href="/authority-service/access">Account</a>
   <button disabled={busy} onClick={()=>void load()}>Refresh queue</button></div></header>
  <div className={s.hero}><div><small>TASMANIA · PRIVATE PILOT</small>
   <h1>{active?role[active.role]+" workspace":"Applications and referrals"}</h1>
   <p>Fictional records only. Saved actions persist. Notices stay in the pilot inbox.</p></div></div>
  {!file&&children}
  <p role="status">{busy?"Checking case access…":message}</p>
  {!file&&items&&<section className={s.panel}><h2>Assigned cases · {items.length}</h2>
   {!items.length&&<p>No eligible cases. Only explicitly enabled fictional enrolments appear here. Council access opens on referral and ends after advice.</p>}
   {items.map(i=><button className={s.case} disabled={busy} key={i.id} onClick={()=>void load(i.id)}>
    <strong>{i.label}</strong><span>{i.authority}</span>{i.version&&<span>v{i.version} · {pilotStatus(i)}</span>}<b className={s.tag}>{role[i.role]}</b></button>)}
  </section>}
  {active&&file&&<div className={s.grid}>
   <article className={s.panel}><small>{active.authority} · {active.id.slice(0,8)}</small>
    <h2>{active.label} · v{file.version}</h2>
    <p>{pilotStatus(file)}</p>
    {file.expiry&&<p>Current expiry {file.expiry} · Usual window {file.opens} to {file.closes}</p>}
    {file.provisional&&<p>Provisional approval active. Assess the final program independently.</p>}
    <section className={a.next} aria-label="Case handover">
     <strong>{file.expiry?"Renewal":"Initial application"} · revision {file.revision}</strong>
     <p>{handover(file)}</p>
     {file.history.length>0&&<small>Last visible action · {labels[file.history.at(-1)!.action]} · {new Date(file.history.at(-1)!.at).toLocaleDateString("en-AU",{timeZone:"Australia/Hobart"})}</small>}
    </section>
    {file.actions.length>0&&<h3>Available actions</h3>}
    {file.actions.map(k=><button className={a.option} key={k} disabled={busy} aria-pressed={op===k} onClick={()=>{if(op!==k){showPreview(null);warn("");draft.current=null;restore({})}choose(k)}}>{labels[k]}</button>)}
    {op&&<form key={op+formKey} onSubmit={submit} className={a.form}>
     <h3>{labels[op]}</h3>
     {["conditional","refuse","approve"].includes(op)&&<p>This records the determination and creates a draft notice. Check it before releasing it separately.</p>}
     {op==="release"&&<pre>{wording(file.history[file.history.length-1])}</pre>}
     {shared&&<p>Use fictional information only. Remove private notes, contact details and unrelated names before previewing the shared text.</p>}
     {fields[op].map(k=><label key={k}>{names[k]}<textarea disabled={busy} name={k} required maxLength={5000} rows={k==="program"?7:4}
      onChange={e=>{
       if(shared){showPreview(null);warn("")}
       if(file.role!=="family"||!(op==="apply"||op==="revise"))return;
       const values=Object.fromEntries(new FormData(e.currentTarget.form!).entries());
       dirty(true);draft.current={id:file.id,revision:file.revision,stamp:snapshot?.stamp??null,action:op,values:Object.fromEntries(fields[op].map(key=>[key,String(values[key]??"")]))};
      }}
      defaultValue={restored[k]??(op==="revise"?file.history.filter(e=>e.details.program).at(-1)?.details[k]:"")}/></label>)}
     {programForm?<div className={a.draft}>
      <p role="status">{changed?"Unsaved edits. ":snapshot?.stamp?"Private draft. ":"No saved draft. "}
       {snapshot?.savedAt&&"Last saved "+new Date(snapshot.savedAt).toLocaleString("en-AU",{timeZone:"Australia/Hobart"})+" Hobart."}</p>
      <p>Save before leaving to resume on another device. Only application text is saved. Use fictional details only.</p>
      <button type="button" disabled={busy||!changed} onClick={e=>edit("save",e.currentTarget.form!)}>Save private draft</button>
      {(snapshot?.stamp||changed)&&<button type="button" disabled={busy} onClick={e=>edit("discard",e.currentTarget.form!)}>Discard draft</button>}
     </div>:<p>Refresh or switching tabs clears unsaved text.</p>}
     {problem&&<p role="alert">{problem}</p>}
     {shared&&preview&&<section className={a.next}>
      <h3 ref={previewHeading} tabIndex={-1}>Review the shared text · Program v{file.version}</h3>
      <p>{op==="report"?"For the registrar and THEAC reviewer.":"Referral request for THEAC."} Edit the fields above to remove anything private. Each edit requires another preview.</p>
      {fields[op].map(k=><div key={k}><strong>{names[k]}</strong><pre>{preview[k]}</pre></div>)}
     </section>}
     {(!shared||preview)&&<label><input type="checkbox" disabled={busy} required/> {confirmation(op)}</label>}
     <button disabled={busy} className={s.primary}>{shared&&!preview?"Preview shared text":programForm?"Confirm and submit":"Confirm and save"}</button>
    </form>}
   </article>
   <aside className={s.panel}><h2>{file.role==="family"?"Pilot inbox and submissions":"Case history"}</h2>
    {file.history.length===0&&<p>No visible entries yet.</p>}
    {[...file.history].reverse().map((e,i)=><details className={a.entry} key={e.seq} open={i===0}>
     <summary>{e.action==="release"?"Decision notice · "+(outcomes[e.details.decision]??"Released"):labels[e.action]} · v{e.version}</summary><pre>{wording(e)}</pre>
    </details>)}
    <p>Illustrative correspondence only. No legal effect.</p>
   </aside>
  </div>}
 </main>;
}
