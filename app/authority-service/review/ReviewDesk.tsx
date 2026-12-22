"use client";
import type {Authority,ReviewAction} from "../workspace";
import {integrityError,sourceLabel,matchesSeal,type Integrity} from "./integrity";
import {Connection} from "./Connection";
import {Checklist,Reflections,makeRequest,withNotes} from "./Requirements";
import { liveBackend } from "@/lib/authority-enrolment/review-backend";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import {prepareFile, ReviewError, type EvidenceFile} from "./shareFiles";
import Image from "next/image";
import MyLearnaIdentity from "@/app/components/MyLearnaIdentity";
import { supabase } from "@/lib/supabaseClient";
import {Registrations} from "./Registration";
import {FrameworkPanel} from "./FrameworkPanel";
import {sentGuidance,type Framework} from "../framework";
import {Overview} from "./Overview";
import {Assurance} from "./Assurance";
import {Configuration} from "./Configuration";
import {Monitoring} from "./Monitoring";
import {Workflow} from "./Workflow";
import {CaseDesk} from "./CaseDesk";
import {OfficerAssessment} from "./OfficerAssessment";
import {EvidenceMap} from "./EvidenceMap";
import {FamilyDashboard} from "./FamilyDashboard";
import {Pathways} from "./Pathways";
import {Messages} from "./Messages";
import {Visits} from "./Visits";
import {Executive} from "./Executive";
import {Changes} from "./Changes";
import {Surveillance,WatchNotice} from "./Surveillance";
import {EvidenceWorkbench} from "./EvidenceWorkbench";
import {Knowledge} from "./Knowledge";
import {Harmonisation} from "./Harmonisation";
import {Reporting} from "./Reporting";
import a from "./overview.module.css";
import {Administration,type Office} from "./Administration";
import { Planning,Management } from "./Operations";
import s from "./review.module.css";

import { states, dayKey, prepareQueue, type Case, type State } from "./queue";
type Params = Record<string, unknown>;
type Sample = { title:string; body:string; observed_on:string };
type Item = Sample & { id:string; updated_at:string };
type Activity = { action:string; role:string; at:string };
export type Review = Case & {seals?:Record<number,string>;version:number; enrolment_events:Activity[]; events:(Activity & {version:number;data:{
  focus:string; prompt:string; due:string; samples:Sample[]; statement:string; text:string; reason:string; finding:string;
}})[]};
export type { EvidenceFile } from "./shareFiles";
type Receipt = {integrity?:Integrity;source:"direct"|"portfolio"; files:EvidenceFile[]};
function Attachments({files}:{files:EvidenceFile[]}){
 return <>{files.map((f,i)=>f.kind==="png"?<Image key={i} className={s.photo} src={"data:image/png;base64,"+f.content} width={640} height={480} unoptimized alt={"Learning sample "+(i+1)}/>:
 <button type="button" className={s.secondary} key={i} onClick={()=>{
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(f.content),c=>c.charCodeAt(0))],{type:"application/octet-stream"}));
 a.download="submitted-"+(i+1)+".pdf";a.click();const href=a.href;setTimeout(()=>URL.revokeObjectURL(href),30000)
 }}>Download PDF {i+1} · unscanned</button>)}</>
}
const date = (v:string) => new Date(v.slice(0,10)+"T12:00:00Z").toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const actions:Record<string,string> = {opened:"Invitation issued",reissued:"Invitation replaced",closed:"Enrolment closed",claimed:"Invitation accepted",request:"Evidence requested",submit:"Evidence submitted",question:"Question sent",reply:"Reply received",record:"Outcome recorded",reassigned:"Officer changed"};
const activityTime = (v:string) => new Date(v).toLocaleString("en-AU",{dateStyle:"medium",timeStyle:"short"});
const safeError = "This review is unavailable. Return to the dashboard to check your access.";
const stale = "This record changed. Refresh and check the latest version before sending.";
const failure = "We could not confirm this step. Refresh the record before trying again.";

async function rpc<T>(name:string, args:Params={},action?:ReviewAction): Promise<T> {
  const {data,error} = action?await action(name,args):await supabase.rpc("authority_review_"+name,args);
  if(error) throw new ReviewError(error.code==="PT422"?integrityError:error.code==="42501"?safeError:error.code==="PT409"||error.code==="23505"?stale:error.code==="22023"?"Check the required fields and photo size.":failure);
  return data as T;
}
const errorMessage=(e:unknown)=>e instanceof ReviewError?e.message:failure;
function Tag({state}:{state:State}){return <span data-state={state} className={s.pill}>{states[state]}</span>}
function Work({sample}:{sample:Sample}){return <article className={s.sample}><small>{date(sample.observed_on)}</small><h3>{sample.title}</h3><p>{sample.body}</p></article>}

type Preview = { input:Params; sample:Sample; statement:string; files:EvidenceFile[];extra:Sample[] };
type Send = (kind:string, values:Params)=>Promise<void>;
function Respond({review,busy,send}:{review:Review;busy:boolean;send:Send}){
  const reply=review.state==="asked";
  const [attach,setAttach]=useState(false);
  const [count,setCount]=useState(0);
  const [people,setPeople]=useState<{id:string;label:string}[]>([]);
  const [journal,setJournal]=useState(false);
  const [learner,setLearner]=useState("");
  const [entries,setEntries]=useState<Item[]>([]);
  const [waiting,setWaiting]=useState(false);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [error,setError]=useState("");
  const sequence=useRef(0);
  const [compressing,setCompressing]=useState(false);
  async function choose(active:boolean,person=""){
    const seq=++sequence.current;
    setLearner(person);setEntries([]);setJournal(active);setWaiting(active);setError("");setPreview(null);
    if(!active)return;
    try{
      const id={p_enrolment_id:review.id};
      if(!person){
        const list=await rpc<typeof people>("learners",id);
        if(seq===sequence.current)setPeople(list);
      }else{
        const data=await rpc<Item[]>("samples",{...id,p_learner_id:person});
        if(seq===sequence.current)setEntries(data);
      }
    }catch(e){if(seq===sequence.current)setError(errorMessage(e))}
    finally{if(seq===sequence.current)setWaiting(false)}
  }
  async function prepare(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy||compressing||waiting)return;
    const data=new FormData(event.currentTarget);
    setCompressing(true);setError("");
    try{
      const value=(k:string)=>String(data.get(k)??"").trim();
      const statement=withNotes(data,value("statement"));
      if(statement.length>(reply?1200:2000))throw new ReviewError("Shorten the response including reflections to "+(reply?1200:2000)+" characters.");
      if(reply&&!attach){
        if(!value("statement"))throw new ReviewError("Enter your reply.");
        await send("reply",{text:statement});
        return;
      }
      const picked=journal?entries.find(x=>x.id===value("sample")):undefined;
      if(journal&&!picked) throw new ReviewError("Select a matching learner and work sample.");
      const sample= picked ?? {title:value("title"),body:value("body"),observed_on:value("observed_on")};
      if(!value("statement")||!sample.body||!sample.title)throw new ReviewError("Complete the statement and work sample.");
      const selected=data.getAll("photo").filter((f):f is File=>typeof f!=="string"&&f.size>0);
      if(selected.length>4)throw new ReviewError("Choose up to four files.");
      const files:EvidenceFile[]=[];
      for(const file of selected)files.push(await prepareFile(file));
      if(JSON.stringify(files).length>2950000)throw new ReviewError("Reduce the total attachment size to 2 MB.");
      const extra=Array.from({length:count},(_,i)=>({title:value("title"+i),body:value("body"+i),observed_on:value("date"+i)}));
      setPreview({statement,sample,files,extra,input:{p_statement:statement,p_files:files,p_extra:extra,
        p_learner_id:journal?learner:null,p_sample_id:picked?.id??null,p_updated_at:picked?.updated_at??null,
        p_direct:journal?null:sample,p_image:null}});
    }catch(e){setError(e instanceof ReviewError?e.message:"Could not prepare these attachments. Check the file sizes.")}
    finally{setCompressing(false)}
  }
  return <section className={s.card}>
    <form onSubmit={prepare} hidden={!!preview}><h2>{reply?"Respond to the officer":"Your response"}</h2>
      <p>Already using MyLearna Homeschool? Choose work in <a href="/my-portfolio">My Portfolio</a> or preview a PDF in <a href="/my-reports">My Reports</a> and select Submit to Authority. You can also respond directly below.</p>
      <fieldset disabled={compressing||busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
      <label>{reply?"Your reply":"What has changed and what comes next?"}<textarea name="statement" rows={3} maxLength={reply?1200:2000} required/></label>
      <Reflections review={review}/>
      {reply&&<label className={s.check}><input type="checkbox" checked={attach} onChange={event=>{setAttach(event.target.checked);setError("")}}/>Attach evidence to this reply</label>}
      {(!reply||attach)&&<>
      <div className={s.actions}>
        <button type="button" className={journal?s.secondary:s.primary} aria-pressed={!journal} onClick={()=>void choose(false)}>New example</button>
        <button type="button" className={journal?s.primary:s.secondary} aria-pressed={journal} onClick={()=>void choose(true)}>My portfolio</button>
      </div>
      {journal?<><p>Only the connected learner’s portfolio is available. Only the selected text and date will be copied. Journal photos and reflections stay private.</p>
        <label>Homeschool learner<select name="learner" required value={learner} onChange={e=>void choose(true,e.target.value)}>
          <option value="">Choose learner</option>{people.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
        {waiting?<p role="status">Checking your portfolio…</p>:!people.length?<p>No verified connection. Use New example or check your connection above.</p>:learner&&
          <label>Work sample<select required name="sample" key={learner} defaultValue=""><option value="">Choose a sample</option>
          {entries.map(x=><option key={x.id} value={x.id}>{x.title} · {date(x.observed_on)}</option>)}</select>
          <small>{entries.length?"Up to 40 recent individual entries.":"No suitable individual entries. Try New example."}</small></label>}
      </>:<><label>Sample title<input required name="title" maxLength={150}/></label><label>Observation date<input type="date" name="observed_on" required/></label>
        <label>What did the learner do?<textarea required name="body" rows={3} maxLength={1800}/></label></>}
      {Array.from({length:count},(_,i)=><section className={s.sample} key={i}><h3>Example {i+2}</h3>
      <label>Title<input name={"title"+i} required maxLength={150}/></label>
      <label>Observation date<input type="date" required name={"date"+i}/></label>
      <label>Description<textarea required name={"body"+i} maxLength={1800}/></label></section>)}
      <div className={s.actions}>{count<3&&<button type="button" className={s.secondary} onClick={()=>setCount(count+1)}>Add another example</button>}
      {count>0&&<button type="button" className={s.link} onClick={()=>setCount(count-1)}>Remove last example</button>}</div>
      <label>Photos or PDFs (optional)<input type="file" multiple name="photo" accept="image/jpeg,image/png,image/webp,application/pdf"/>
      <small>Up to 4 files. PDFs up to 1 MB each, photos up to 8 MB before resizing. Combined limit after resizing is 2 MB. PDFs are shared in full, including metadata.</small></label>
      <small>Use fictional material only. Check the resized image in the preview.</small></>}
      {error&&<p className={s.alert} role="alert">{error}</p>}
      <button type="submit" className={s.primary} disabled={waiting||compressing}>{reply&&!attach?"Send reply":"Preview submission"}</button></fieldset>
    </form>
    {preview&&<form onSubmit={e=>{e.preventDefault();void send("submit",preview.input)}}>
      <h2>Preview submission</h2><p>{review.learner} · {review.authority}</p><Checklist review={review} draft={{statement:preview.statement,samples:[preview.sample,...preview.extra]}}/><p>{preview.statement}</p><Work sample={preview.sample}/>
      {preview.extra.map((x,i)=><Work key={i} sample={x}/>)}<Attachments files={preview.files}/>
      <label className={s.check}><input type="checkbox" name="confirm" required/>I confirm this is the correct learner and want to share this dated copy with the authority. Later journal edits will not change it.</label>
      <div className={s.actions}><button type="button" disabled={busy} className={s.secondary} onClick={()=>setPreview(null)}>Edit</button>
      <button className={s.primary} disabled={busy}>{reply?"Send reply with evidence":"Submit evidence"}</button></div></form>}
  </section>
}

function Decision({r,busy,send,template,suggestions=[],references=[]}:{references?:string[];suggestions?:string[];template?:{focus:string;prompt:string;due?:string};r:Review;busy:boolean;send:Send}){
  const [question,editQuestion]=useState("");
  const [number,setNumber]=useState("");
  const [problem,setProblem]=useState("");
  const [mode,setMode]=useState<"question"|"record"|null>(null);
  const guidance=sentGuidance(r.events.filter(e=>e.action==="request").at(-1)?.data.prompt??"");
  const officer=r.role==="officer", action=(r.state==="new"||r.state==="done")&&officer?"request":r.state==="ready"&&officer?mode:null;
  if(!action)return officer&&r.state==="ready"?<div className={s.actions}><button className={s.secondary} onClick={()=>setMode("question")}>Ask a question</button>
    <button className={s.primary} onClick={()=>setMode("record")}>Record outcome</button></div>:null;
  return <form className={s.card} onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);const t=(k:string)=>String(f.get(k)??"").trim();
    let prompt="";
    try{if(action==="request")prompt=makeRequest(f)}catch(e){setProblem((e as Error).message);return}
    setProblem("");
    const label=t("finding")==="sufficient"?guidance?.sufficient:guidance?.visit;
    const cited=f.getAll("cite").filter(v=>references.includes(String(v)));
    const reason=(label?label+" · ":"")+t("reason")+(cited.length?"\nEvidence reviewed · "+cited.join(", "):"");
    if(action==="record"&&(!t("reason")||reason.length>1500)){setProblem("Enter a reason and keep the complete finding within 1,500 characters.");return}
    void send(action,action==="request"?{focus:t("focus"),due:t("due"),prompt}:action==="record"?{finding:t("finding"),reason}:{text:t("text")});
  }}>
    {action==="request"?<><h2>Request evidence</h2><label>Review focus<input name="focus" required maxLength={80} defaultValue={template?.focus??"Numeracy"}/></label>
      <label>Due date<input required name="due" type="date" defaultValue={template?.due}/></label><label>What should the family show?<textarea name="prompt" defaultValue={template?.prompt} required maxLength={800} rows={3}/></label>
      <label>Evidence checklist<select name="number" value={number} onChange={e=>setNumber(e.target.value)}>
        <option value="">Written request only</option>{[1,2,3,4].map(n=><option key={n} value={n}>{n} learning example{n>1?"s":""}</option>)}
      </select></label>
      {number&&<><label className={s.check}><input type="checkbox" name="parent"/>Parent reflection</label>
        <label className={s.check}><input type="checkbox" name="student"/>Learner reflection</label>
        <label>Reporting period start (optional)<input type="date" name="start"/></label>
        <label>Reporting period end (optional)<input type="date" name="end"/></label></>}
      {problem&&<p role="alert">{problem}</p>}</>:
     action==="record"?<><h2>Record review outcome</h2><p>This finding applies to this evidence request. Registration is separate.</p>
     {guidance&&<p className={s.note}>Criteria from the request · {guidance.criteria}</p>}
     {problem&&<p role="alert">{problem}</p>}
     <label>Finding<select name="finding" required defaultValue=""><option value="">Choose a finding</option><option value="sufficient">Evidence sufficient{guidance?" · "+guidance.sufficient:""}</option><option value="visit">Discuss at next visit{guidance?" · "+guidance.visit:""}</option></select></label>
     {!!references.length&&<details><summary>Cite examples in the shared finding</summary>
      {references.map(ref=><label key={ref} className={s.check}><input type="checkbox" name="cite" value={ref}/>{ref}</label>)}
     </details>}
     <label>Reason and next step<textarea name="reason" required rows={3} maxLength={1500}/></label><label className={s.check}><input name="confirm" type="checkbox" required/>I have reviewed the evidence and replies.</label></>:
     <>
      {!!suggestions.length&&<div className={s.stack}><h3>Suggested follow-up</h3>
        <small>Choose a draft and edit before sending. Clear the field to choose a different draft.</small>
        {suggestions.map(q=><button type="button" className={s.secondary} key={q} disabled={!!question} onClick={()=>editQuestion(q)}>{q}</button>)}
      </div>}
      <label>Your question<textarea name="text" value={question} onChange={e=>editQuestion(e.target.value)} required maxLength={1200} rows={4}/></label></>}
    <div className={s.actions}>{mode&&<button type="button" className={s.secondary} disabled={busy} onClick={()=>setMode(null)}>Cancel</button>}
    <button type="submit" className={s.primary} disabled={busy}>{({record:"Save outcome",question:"Send question",request:"Request evidence",reply:"Send reply"})[action]}</button></div>
  </form>
}

export type Detail={record:Review;receipts:Record<number,Receipt>};
async function readReview(id:string,action:ReviewAction):Promise<Detail>{
  const args={p_enrolment_id:id};
  const record=await rpc<Review>("read",args,action);
  const receipts:Detail["receipts"]={};
  for(const ev of record.events.filter(e=>e.action==="submit"||(e.action==="reply"&&e.data.samples))){
    const receipt=await rpc<Receipt|null>("files",{...args,p_revision:ev.version},action);
    if(!matchesSeal(record.seals?.[ev.version],receipt?.integrity))throw new ReviewError(integrityError);
    if(!receipt)continue;
    for(const f of receipt.files){
      const bytes=Uint8Array.from(atob(f.content),c=>c.charCodeAt(0));
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
      if(hash!==f.digest)throw new ReviewError(integrityError);
    }
    receipts[ev.version]=receipt;
  }
  return {record:{...record,id},receipts};
}
function Current({detail,send,busy,reviewAction,framework,correction}:{correction?:(revision:number)=>void;framework?:Framework;reviewAction:ReviewAction;detail:Detail;send:Send;busy:boolean}){
  const {record:r,receipts}=detail;
  const [template,setTemplate]=useState<{focus:string;prompt:string;due?:string}>();
  const [pdfError,warn]=useState(false);
  const [another,start]=useState(false);
  const lastRequest=Math.max(0,...r.events.filter(e=>e.action==="request").map(e=>e.version));
  const officer=r.role==="officer";
  const current=r.events.filter(e=>e.version>=lastRequest);
  const replies=current.filter(e=>["submit","reply"].includes(e.action));
  const latest=replies[replies.length-1];
  const display=officer&&latest?[latest,...current.filter(e=>e!==latest)]:current;
  const counts=(ev:Review["events"][number])=>{
    const work=ev.data.samples??[];
    const planned=work.filter(x=>x.body.startsWith("Calendar · planned only")).length;
    const reports=work.filter(x=>x.body.startsWith("Reviewed PDF")).length;
    const n=work.length-planned-reports;
    const attachments=receipts[ev.version]?.files.length??0;
    return [n+" learning example"+(n===1?"":"s"),planned?planned+" planned":null,reports?reports+" report":null,
      ev.action==="reply"?"1 guardian reply":"1 guardian statement",attachments+" attachment"+(attachments===1?"":"s")].filter(Boolean).join(" · ");
  };
  const integrity=(version:number)=>r.seals?.[version]?<details>
    <summary>Stored revision verified · {version}</summary>
    <p>MyLearna checked the stored content and attachments against the original revision fingerprint. This does not verify authorship.</p>
    <small>SHA-256 · {r.seals[version]}</small>
  </details>:<small>Earlier revision · no integrity fingerprint</small>;
  const history=[...r.enrolment_events,...r.events].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  return <>
    <div className={s.title}><div><h1>{r.learner}</h1><p>{r.authority} · {officer?"Assigned to you":"Family response"}</p></div><Tag state={r.state}/></div>
    <div className={s.columns}><div className={s.stack}>
      {r.state==="new"&&!officer&&<section className={s.card}><h2>Waiting for the first request</h2><p>Your enrolment is linked. Nothing in your personal portfolio has been shared.</p></section>}
      {!officer&&r.state!=="closed"&&<Connection key={r.id} id={r.id} name={r.learner}/>}
      {officer&&latest&&<div className={s.actions}><button type="button" className={s.link} onClick={()=>document.getElementById("latest-response")?.focus()}>Latest response</button><button type="button" className={s.link} onClick={()=>document.getElementById("original-request")?.focus()}>Original request</button>
       {replies.length>1&&<button type="button" className={s.link} onClick={()=>document.getElementById("previous-response")?.focus()}>Earlier evidence</button>}
       {r.state==="ready"&&<button type="button" className={s.link} onClick={()=>document.getElementById("decision")?.focus()}>Review decision</button>}</div>}
      {lastRequest>1&&<details className={s.card}><summary>Previous reviews</summary>
        {r.events.filter(e=>e.version<lastRequest).map(e=><article key={e.version} className={s.sample}>
        <strong>{actions[e.action]} · {activityTime(e.at)}</strong>{integrity(e.version)}{e.data.samples&&<small>{sourceLabel(receipts[e.version]?.integrity)}</small>}
        <p>{e.data.focus} {e.data.prompt}{e.data.statement}{e.data.text}{e.data.finding} {e.data.reason}</p>
        {e.data.samples?.map((x,i)=><Work key={i} sample={x}/>)}<Attachments files={receipts[e.version]?.files??[]}/></article>)}</details>}
      {!officer&&r.state==="asked"&&<button className={s.primary} onClick={()=>document.getElementById("reply-options")?.scrollIntoView()} type="button">Go to question and reply ↓</button>}
      {display.map(({action,role,at,version,data})=><section tabIndex={-1} className={s.card} id={officer&&version===latest?.version?"latest-response":action==="request"?"original-request":officer&&version===replies[0]?.version?"previous-response":action==="question"&&version===r.version?"reply-options":undefined} key={version}>
        {officer&&version===latest?.version&&<strong className={s.next}>Latest response · Revision {version}</strong>}
        {action==="request"?<><h2>{data.focus} review</h2><p style={{whiteSpace:"pre-line"}}>{data.prompt}</p><small>Due {date(data.due)}</small>{!officer&&<Checklist review={r}/>}</>:
        action==="submit"||(action==="reply"&&data.samples)?<><h2>{action==="reply"?"Guardian reply with evidence":""}{action==="submit"&&(officer?"Submitted evidence":"Your submitted copy")}</h2>
          <small>{sourceLabel(receipts[version]?.integrity)} · {activityTime(at)}</small>
          <h3>{action==="reply"?"Reply":"Guardian statement"}</h3><p>{data.statement||data.text}</p>{data.samples.map((x,i)=><Work key={i} sample={x}/>)}
          <Attachments files={receipts[version]?.files??[]}/></>:
        action==="record"?<><h2>{data.finding==="sufficient"?"Evidence sufficient":"Discuss at next visit"}</h2><p>{data.reason}</p>
          <small>Recorded {activityTime(at)} · This finding does not decide registration.</small></>:
         <div className={s.message} data-role={role}><strong>{role==="officer"?"Question from the officer":"Guardian reply"}</strong><p>{data.text}</p><small>{activityTime(at)}</small></div>}
        {integrity(version)}
      </section>)}
      {officer&&lastRequest>0&&r.state!=="closed"&&!another&&<OfficerAssessment detail={detail} action={reviewAction}>
        {(token,suggestions,references)=><div id="decision" tabIndex={-1}><Decision r={r} busy={busy} suggestions={suggestions} references={references}
          send={(kind,data)=>send("assessment",{p_action:kind,p_data:data,p_token:token})}/></div>}
      </OfficerAssessment>}
      {officer&&lastRequest>0&&!another&&r.state!=="done"?null:(r.state==="waiting"||r.state==="asked")&&!officer?<Respond review={r} busy={busy} send={send}/>:officer&&r.state==="done"&&!another?<button className={s.secondary} onClick={()=>start(true)}>Start another review</button>:<div id="decision" tabIndex={-1}><Decision key={JSON.stringify(template)} template={template} r={r} busy={busy} send={send}/></div>}
    </div><aside className={s.stack}>
      {!officer&&r.events.some(e=>["submit","reply"].includes(e.action))&&<section className={s.card}><h2>Submission receipts</h2>
        {r.events.filter(e=>["submit","reply"].includes(e.action)).reverse().map(e=><p key={e.version}><strong>{e.action==="reply"?"Reply":"Evidence"} received · Revision {e.version}</strong><br/>{activityTime(e.at)}<br/>
          {counts(e)}
          {correction&&<><br/><button disabled={busy} className={s.link} onClick={()=>correction(e.version)}>Request correction for revision {e.version}</button></>}</p>)}
        <small>A receipt confirms submission. A correction request goes to the case inbox and leaves the original intact.</small>
      </section>}
      <section className={s.card}><h2>Review details</h2><p>{r.authority}</p><small>{officer?"Review officer":"Authorised guardian"} · Revision {r.version}</small></section>
      {r.events.some(e=>e.action==="record")&&<section className={s.card}><h2>Review record</h2>
      <button className={s.secondary} onClick={async()=>{try{
        warn(false);const {saveRecord}=await import("./record");const fresh=await readReview(r.id,reviewAction);
        if(fresh.record.version!==r.version||fresh.record.role!==r.role)throw Error();await saveRecord(fresh)
      }catch{warn(true)}}}>Download completed reviews (PDF)</button>
      {pdfError&&<p role="alert">Refresh the review before downloading.</p>}</section>}
      {officer&&r.state!=="closed"&&<Planning framework={framework} reviewAction={reviewAction} id={r.id} apply={["done","new"].includes(r.state)?t=>{setTemplate(t);start(true)}:undefined}/>}
      <p className={s.note}>Only submitted material is shared with the assigned officer. Private journal entries and reflections stay with the family.</p>
      <section className={s.card}><h2>File activity</h2>{history.map((x,i)=><div key={i} className={s.message}>
        <strong>{actions[x.action]}</strong><small>{x.role} · {activityTime(x.at)}</small></div>)}</section>
    </aside></div>
  </>;
}

function Dashboard({rows,office,open,home}:{home:string;rows:Case[];office:boolean;open:(id:string)=>void}){
  const tab=typeof window==="undefined"?"":location.hash.slice(1);
  const familyTab=["requests","submitted","outcomes","deadlines"].includes(tab);
  const [filter,setFilter]=useState(familyTab&&tab!=="requests"?tab:"all");
  const [query,setQuery]=useState("");
  const [limit,setLimit]=useState(25);
  const staff=office;
  const scope=staff?"officer":"guardian";
  const now=new Date();
  const items=prepareQueue(rows.filter(x=>x.role===scope),now);
  const count=(key:string)=>items.filter(x=>x.filters.includes(key)).length;
  const shown=items.filter(({row,filters})=>filters.includes(filter) &&
    [row.learner,row.focus,row.authority].some(v=>v?.toLowerCase().includes(query.trim().toLowerCase())));
  const select=(key:string)=>{setFilter(key);setLimit(25)};
  const reset=()=>{setQuery("");select("all")};
  const percent=count("active")?Math.round(100*count("done")/count("active")):0;
  const stats=staff?[["outstanding","Open reviews","◉"],["ready","Responses to review","✓"],["soon","Due within 7 days","◷"],["late","Overdue","!"]]
    :[["action","Your next steps","→"],["done","Reviewed","✓"],["soon","Due within 7 days","◷"],["late","Overdue","!"]];
  const labels: Record<string,string>={...states,submitted:"Submitted evidence",outcomes:"Review outcomes",deadlines:"Reporting deadlines",all:"All reviews",outstanding:"Open reviews",active:"Active learners",action:"Your next steps",awaiting:"Awaiting family",late:"Overdue",soon:"Due within 7 days"};
  return <>
    <div className={s.title}><div><h1>{staff?"Review dashboard":"Your evidence requests"}</h1>
      <p>{staff?"Your assigned reviews":"Select a learner to see their request and submitted copy."}</p></div>
      {staff&&<a href={home} className={s.primary}>Register learner</a>}
    </div>
    <div className={s.stats}>{stats.map(([key,label,icon])=>
      <button key={key} aria-pressed={key===filter} onClick={()=>select(key)}><span aria-hidden="true">{icon}</span><div><b>{count(key)}</b><small>{label}</small></div></button>)}</div>
    <div className={s.columns}><section className={s.card}>
      <div className={s.title}><h2>Review queue</h2><button className={s.link} onClick={reset}>View all</button></div>
      <label>Search reviews<input type="search" placeholder="Learner, authority or focus" value={query} onChange={e=>{setQuery(e.target.value);setLimit(25)}}/></label>
      <div className={s.title}><strong aria-live="polite">{labels[filter]} · {shown.length}</strong><small>Priority first</small></div>
      {!shown.length&&<p>{items.length?"No reviews match this filter.":"There are no reviews to show yet."}</p>}
      {shown.slice(0,limit).map(({row:x,action,late,soon,deadline})=><button className={s.row} key={x.id} onClick={()=>open(x.id)}>
        <span className={s.avatar} aria-hidden="true">{x.learner.trim().split(/\s+/).slice(0,2).map(v=>v[0]).join("").toUpperCase()}</span>
        <div><strong>{x.learner}</strong><small>{x.authority}</small><small>{x.focus||states[x.state]}{deadline?" · Due "+date(deadline):""}</small>
          {(late||soon)&&<small className={late?s.overdue:s.next}>{late?"Overdue":deadline===dayKey(now)?"Due today":"Due soon"}</small>}
        </div><span className={s.status}><Tag state={x.state}/>{action&&<small className={s.next}>{action} →</small>}</span></button>)}
      {shown.length>limit&&<button className={s.link} onClick={()=>setLimit(v=>v+25)}>Show more ({shown.length-limit} remaining)</button>}
    </section><aside className={s.stack}>
      <section className={s.card}><h2>Needs attention</h2>
        {(staff?["new","waiting","asked","ready","late","soon"]:["action","late","soon"]).map(k=><button key={k} className={s.legend} aria-pressed={filter===k} onClick={()=>select(k)}><span>{labels[k]}</span><b>{count(k)}</b></button>)}
        <small>Deadlines use your local date and apply to the first submission.</small>
      </section>
      <section className={s.card}><h2>Review progress</h2>
        {staff&&<div className={s.progress} style={{"--done":percent+"%"} as CSSProperties}><div><strong>{percent}%</strong><small>reviewed</small></div></div>}
        {Object.entries(states).map(([k,l])=><button className={s.legend} key={k} aria-pressed={filter===k} onClick={()=>select(k)}><span>{l}</span><b>{count(k)}</b></button>)}</section>
      <p className={s.note}>This pilot uses fictional records only. Findings apply to individual evidence requests.</p></aside>
    </div></>;
}

export default function ReviewDesk({office,userId,peers=[],registrar=false,offices=[],authority,picker,reviewAction,frameworks,registrations=false}:{peers?:Authority[];registrations?:boolean;frameworks?:Framework[]|null;
  authority?:Authority;picker?:React.ReactNode;reviewAction:ReviewAction;offices?:Office[];registrar?:boolean;office:boolean;userId:string}){
  const [versions,saveVersions]=useState(frameworks);
  const landing=registrar?"overview":!office&&registrations?"family":"queue";
  const [view,setView]=useState(landing);
  const [workbenchOpened,setWorkbenchOpened]=useState(false);
  useEffect(()=>{if(view==="workbench")setWorkbenchOpened(true)},[view]);
  const [targetId,setTarget]=useState<string>();
  const [correction,setCorrection]=useState<number>();
  function targetCase(id?:string,revision?:number){setTarget(id);setCorrection(revision)}
  const [familyId,rememberFamily]=useState<string>();
  const sections=[
    ...(landing==="family"?[["family","Family dashboard"]]:[]),
    ...(registrar?[["overview","Authority overview"]]:[]),
    ...(authority&&office&&registrations?[["monitoring","Monitoring & support"],["workflow","Workflow"],["cases","Learner cases"],["configuration","Configuration"]]:[]),
    ["queue",office?"My reviews":"Evidence requests"],
    ...(registrations?[["registrations","Registrations"],["messages","Messages"],["pathways","Exemptions & adjustments"]]:[]),
    ...(authority&&office?[["visits","Visits"]]:[]),
    ...(registrar&&authority?[["executive","Executive intelligence"],["baseline","Universal baseline"],["knowledge","Legislative library"],["surveillance","Regulatory watch"],["workbench","Evidence workbench"],["changes","Legislative changes"],["reporting","Compliance reports"],["assurance","Assurance"]]:[]),
    ...(registrar?[["assign","Assignments and connections"]]:[]),
    ...(offices[0]?.admin?[["framework","Framework"]]:[]),
    ...(offices.length?[[ "staff",offices[0].admin?"Administration":"Team totals" ]]:[])
  ];
  const [rows,setRows]=useState<Case[]|null>(null);
  const [detail,setDetail]=useState<Detail|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [checked,setChecked]=useState<Date|null>(null);
  const [notice,setNotice]=useState("");
  const [changed,setChanged]=useState(false);
  const [offline,setOffline]=useState(false);
  const epoch=useRef(0), pending=useRef(false);
  const retry=useRef<{data:string;key:string}|null>(null);
  const open=useCallback(async(id?:string)=>{
    setNotice("");setChanged(false);setOffline(false);setChecked(null);
    const n=++epoch.current;setDetail(null);setRows(null);setError("");setBusy(false);pending.current=false;retry.current=null;
    try{
      const loaded=id?await readReview(id,reviewAction):await rpc<Case[]>("queue",{},reviewAction);
      if(n!==epoch.current)return;
      setChecked(new Date());
      if(Array.isArray(loaded))setRows(loaded);else setDetail(loaded);
    } catch(e){if(n===epoch.current)setError(errorMessage(e))}
  },[reviewAction]);
  useEffect(()=>{
    const target=/^#case=([a-f0-9-]{36})$/i.exec(location.hash)?.[1];
    if(target)setView("queue");
    void open(target);
    const {data}=supabase.auth.onAuthStateChange((type,session)=>{
      if(type==="SIGNED_OUT"||session?.user.id!==userId){epoch.current++;setDetail(null);setRows(null);location.replace("/authority-service/access")}
    });
    const restore=(e:PageTransitionEvent)=>{if(e.persisted)void open()};
    window.addEventListener("pageshow",restore);
    return ()=>{epoch.current++;data.subscription.unsubscribe();window.removeEventListener("pageshow",restore)};
  },[userId,open]);
  // Poll only the signed-in user's existing views. Never reload an editable form
  // in the background or fetch attachment bytes just to check a revision.
  useEffect(()=>{
    if(!rows&&!detail)return;
    const n=epoch.current;
    let stopped=false,checking=false;
    const valid=()=>!stopped&&epoch.current===n&&!pending.current;
    async function check(){
      if(document.hidden||checking||!valid())return;
      checking=true;
      try{
        if(detail){
          const previous=detail.record;
          const next=await rpc<Review>("read",{p_enrolment_id:previous.id},reviewAction);
          if(!valid())return;
          if(!next || next.role!==previous.role || next.state==="closed"&&previous.state!=="closed"){
            void open();return;
          }
          if(next.version!==previous.version||next.state!==previous.state){
            const editable=previous.role==="officer"?["ready","new"]:["waiting","asked"];
            if(editable.includes(previous.state)){
              setNotice("This review changed. Copy any draft before loading the update.");
              setChanged(true);
            }else{
              await open(previous.id);
              return;
            }
          }
        }else{
          const next=await rpc<Case[]>("queue",{},reviewAction);
          if(!valid())return;
          if(JSON.stringify(rows)!==JSON.stringify(next))setNotice("Your review queue has changed.");
          setRows(next);
        }
        setOffline(false);
        setChecked(new Date());
      }catch(e){
        if(!valid())return;
        if([safeError,integrityError].includes(errorMessage(e))){
          ++epoch.current;setDetail(null);setRows(null);setError(errorMessage(e));
        }else setOffline(true);
      }finally{checking=false}
    }
    const timer=window.setInterval(check,30000);
    document.addEventListener("visibilitychange",check);
    window.addEventListener("focus",check);
    return ()=>{stopped=true;window.clearInterval(timer);document.removeEventListener("visibilitychange",check);window.removeEventListener("focus",check)};
  },[rows,detail,open,reviewAction]);
  const send:Send=async(kind,values)=>{
    if(!detail||pending.current)return;
    const n=epoch.current, r=detail.record, data=JSON.stringify([r.id,r.version,kind,values]);
    if(retry.current?.data!==data)retry.current={key:crypto.randomUUID(),data};
    pending.current=true;setBusy(true);setError("");
    try{
      const args={p_enrolment_id:r.id,p_version:r.version,p_key:retry.current.key};
      if(kind==="submit")await rpc("bundle",{...args,...values});
      else if(kind==="assessment")await rpc("assessment",{...args,...values},reviewAction);
      else await rpc("write",{...args,p_action:kind,p_data:values},reviewAction);
      if(liveBackend)void fetch("/api/authority-service/notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:args.p_key}),keepalive:true}).catch(()=>{});
      if(n===epoch.current){
        await open(r.id);
        if(n+1===epoch.current&&r.role==="guardian")setNotice("Response received. See Submission receipts for the date and revision.");
      }
    }catch(e){
      if(n===epoch.current){const msg=errorMessage(e);setError(msg);if(msg===integrityError||msg===safeError||msg===stale){setDetail(null);retry.current=null}}
    }finally{if(n===epoch.current){pending.current=false;setBusy(false)}}
  };
  const dashboard=()=>{history.replaceState(null,"",location.pathname+location.search);void open()};
  const home=office?"/authority-service/office?authority="+encodeURIComponent(authority?.id??""):"/authority-service/access";
  const leave=async()=>{epoch.current++;setRows(null);setDetail(null);retry.current=null;
    const {error}=await supabase.auth.signOut({scope:"local"});
    if(error)setError("Unable to sign out. Return to your account and try again.");else location.replace("/authority-service/access")};
  return <div className={s.wrap}>
    <aside className={s.rail}><div><MyLearnaIdentity descriptor={false}/><strong>Governance</strong></div>
      <nav><button className={s.active} onClick={()=>{targetCase(undefined);setView(landing);dashboard()}}>{registrar?"Authority dashboard":landing==="family"?"Family dashboard":"Review dashboard"}</button>
        <a href={home}>{office?"Learner register":"My enrolments"}</a></nav>
      {!office&&<a href="/my-day">Back to My Day</a>}
      <small>Private pilot · Fictional records</small><button onClick={()=>void leave()}>Sign out</button></aside>
    <div className={s.workspace}><header className={s.bar}><strong>MyLearna Governance</strong><a href={home}>{office?"Register":"Account"}</a>
      <button className={s.link} onClick={()=>void leave()}>Sign out</button></header>
      <main className={s.main}>{picker}{(detail||error)&&<button type="button" className={s.link} onClick={dashboard}>Back to dashboard</button>}
        {error&&<div className={s.alert} role="alert">{error} <button className={s.link} onClick={()=>void open(detail?.record.id)}>Refresh</button></div>}
        {checked&&(detail||rows&&view==="queue")&&<div className={s.updates}>
          <small role="status">{offline?"Updates paused. Retrying automatically.":notice||"Automatic updates on"}</small>
          <small>Last checked {checked.toLocaleTimeString("en-AU")}</small>
          {changed&&detail&&<button className={s.link} disabled={busy} onClick={()=>void open(detail.record.id)}>Load update</button>}
          {notice&&rows&&<button className={s.link} onClick={()=>setNotice("")}>Dismiss</button>}
        </div>}
        {rows&&sections.length>1&&<nav aria-label="Workspace sections" className={a.tabs}>
          {registrar&&authority&&<a className={s.link} href="/authority-service/review/demo">Guided demonstration</a>}
          {registrar&&authority&&<a className={s.link} href="/authority-service/review/demo/tasmania">Tasmania pilot</a>}
          <a className={s.link} href="/authority-service/tasmania">Tasmania cases</a>
          {sections.map(([key,label])=><button key={key} aria-pressed={view===key} onClick={()=>{targetCase(undefined);setView(key)}}>{label}</button>)}
        </nav>}
        {rows&&authority&&office&&registrations&&view==="monitoring"&&<Monitoring key={authority.id} action={reviewAction}
          navigate={(to,id)=>{targetCase(id);if(to==="queue"&&id)void open(id);else setView(to)}}/>}
        {rows&&authority&&office&&view==="workflow"&&<Workflow key={authority.id} action={reviewAction}
          navigate={setView} review={id=>void open(id)}/>}
        {rows&&authority&&office&&view==="cases"&&<CaseDesk rows={rows} action={reviewAction}/>}
        {rows&&landing==="family"&&view==="mapping"&&targetId&&<EvidenceMap key={targetId} id={targetId} action={reviewAction}
          back={()=>setView("family")} record={()=>{setView("family");void open(targetId)}}/>}
        {rows&&landing==="family"&&view==="family"&&<FamilyDashboard action={reviewAction} selected={familyId} select={rememberFamily}
          navigate={(to,id)=>{rememberFamily(id);targetCase(id);if(to==="queue")void open(id);else setView(to)}}/>}
        {rows&&registrations&&view==="pathways"&&<Pathways initialId={targetId} key={authority?.id??"guardian"} action={reviewAction}/>}
        {rows&&registrations&&view==="messages"&&<Messages correction={correction} initialId={targetId} action={reviewAction} staff={office}/>}
        {rows&&registrations&&view!=="family"&&view!=="mapping"&&view!=="monitoring"&&view!=="executive"&&view!=="changes"&&view!=="workbench"&&view!=="surveillance"&&view!=="knowledge"&&view!=="baseline"&&<Registrations key={targetId??"all"} initialId={view==="registrations"?targetId:undefined} action={reviewAction} visible={view==="registrations"} open={()=>{targetCase(undefined);setView("registrations")}}/>}
        {rows&&registrar&&authority&&view==="overview"&&<WatchNotice key={authority.id} action={reviewAction} open={()=>setView("surveillance")}/> }
        {rows&&registrar&&view==="overview"&&<Overview reviewAction={reviewAction} register={home} manage={()=>setView("assign")}/>}
        {rows&&authority&&office&&view==="visits"&&<Visits name={authority.name} action={reviewAction}
          guidance={versions?.[0]?.policy?.visit} allocate={registrar?()=>setView("assign"):undefined}/>}
        {rows&&registrar&&authority&&view==="executive"&&<Executive key={authority.id} action={reviewAction} peers={peers} navigate={setView}/>}
        {rows&&registrar&&authority&&view==="baseline"&&<Harmonisation key={authority.id} action={reviewAction} navigate={setView}/>}
        {rows&&registrar&&authority&&view==="knowledge"&&<Knowledge key={authority.id} action={reviewAction} watch={()=>setView("surveillance")}/>}
        {rows&&registrar&&authority&&workbenchOpened&&<div hidden={view!=="workbench"}><EvidenceWorkbench key={authority.id} action={reviewAction}/></div>}
        {rows&&registrar&&authority&&view==="surveillance"&&<Surveillance key={authority.id} action={reviewAction} navigate={setView}/>}
        {rows&&registrar&&authority&&view==="changes"&&<Changes key={authority.id} action={reviewAction} open={()=>setView("assurance")}/> }
        {rows&&registrar&&authority&&view==="reporting"&&<Reporting name={authority.name} action={reviewAction}/> }
        {rows&&registrar&&authority&&view==="assurance"&&<Assurance key={authority.id} action={reviewAction} navigate={setView}/>}
        {rows&&authority&&(registrar||(office&&registrations))&&view==="configuration"&&<Configuration key={authority.id} action={reviewAction} open={()=>setView("assurance")}/>}
        {rows&&authority&&offices[0]?.admin&&view==="framework"&&(versions?
          <FrameworkPanel name={authority.name} versions={versions} save={saveVersions} action={reviewAction}/>:
          <p role="alert">Frameworks unavailable. Reload the page to check access.</p>)}
        {rows&&office&&view==="staff"&&offices.map(o=><Administration key={o.id} office={o} refresh={()=>void open()}/>)}
        {rows&&registrar&&authority&&view==="assign"&&<Management authority={authority}/>}
        {detail?<Current correction={registrations&&!office?revision=>{targetCase(detail.record.id,revision);setView("messages");dashboard()}:undefined} framework={versions?.[0]} reviewAction={reviewAction} key={detail.record.id+"-"+detail.record.version} detail={detail} send={send} busy={busy}/>:rows?view==="queue"&&<Dashboard home={home} rows={rows} office={office} open={id=>void open(id)}/>:!error&&<p role="status">Checking your access…</p>}
      </main></div></div>;
}
