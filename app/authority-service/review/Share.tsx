"use client";
import {useEffect,useRef,useState} from "react";
import {Propose} from "./Pairing";
import {createPortal} from "react-dom";
import Image from "next/image";
import {supabase} from "@/lib/supabaseClient";
import {liveBackend,reviewBackend} from "@/lib/authority-enrolment/review-backend";
import {prepareFile, ReviewError, type EvidenceFile} from "./shareFiles";
import {choices,sample,type Source} from "./selection";
import {Checklist,Reflections,withNotes} from "./Requirements";
import {isCalendarSample} from "./calendarSample";
import type {Review} from "./ReviewDesk";
import type {Case} from "./queue";
import s from "./share.module.css";

type Person={id:string;label:string};
type Proof={sources:{id:string;updatedAt?:string|null}[];key:string;statement:string;samples:ReturnType<typeof sample>[];files:EvidenceFile[]};
const changed="This request or your access has changed. Close and reopen to check the latest details.";
async function read<T>(name:string,id?:string):Promise<T>{
  const {data,error}=await supabase.rpc("authority_review_"+name,id?{p_enrolment_id:id}:{});
  if(error||!data) throw new ReviewError(changed);
  return data as T;
}
function eligible(row:Case){return row.role==="guardian"&&["waiting","asked"].includes(row.state)}

export default function Share(source:Source){
  const [rows,setRows]=useState<Case[]>([]);
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    if(!reviewBackend)return;
    let current=true, seq=0;
    function refresh(){
      const token=++seq;
      void read<Case[]>("queue").then(list=>{
        if(current&&token===seq)setRows(list.filter(r=>r.role==="guardian"&&r.state!=="closed"&&r.state!=="invite"));
      }).catch(()=>{if(current&&token===seq)setRows([])});
    }
    refresh();
    let user="";
    const sub=supabase.auth?.onAuthStateChange?.((event,session)=>{
      const next=session?.user.id||"";
      if(event==="SIGNED_OUT"||(user&&user!==next)){seq++;setRows([]);setOpen(false)}
      user=next;
      if(event==="SIGNED_IN")window.setTimeout(()=>{if(current)refresh()},0);
    });
    window.addEventListener("focus",refresh);
    return ()=>{current=false;sub?.data.subscription.unsubscribe();window.removeEventListener("focus",refresh)};
  },[]);
  const requests=rows.filter(eligible);
  const portfolio=source.entries&&!source.report;
  if(!(portfolio?rows:requests).length&&!open)return null;
  return <>
    {portfolio&&rows.length>0&&<Propose key={source.family+"-"+source.learner} family={source.family} learner={source.learner} rows={rows}/>}
    {requests.length>0&&<button type="button" className={s.launch} onClick={()=>setOpen(true)}>Submit to Authority</button>}
    {open&&createPortal(<Dialog source={source} rows={requests} close={id=>{
      setOpen(false);if(id)setRows(prev=>prev.filter(x=>x.id!==id));
    }}/>,document.body)}
  </>;
}
function Dialog({source,rows,close}:{source:Source;rows:Case[];close:(id?:string)=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [id,setId]=useState("");
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  useEffect(()=>{
    const el=ref.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog ref={ref} className={s.dialog} aria-label="Submit to Authority" onCancel={e=>{
    e.preventDefault();if(!busy)close(done?id:undefined);
  }}>
    <div className={s.top}><h2>{done?"Evidence submitted":"Submit to Authority"}</h2>
    <button type="button" disabled={busy} onClick={()=>close(done?id:undefined)}>Close</button></div>
    {done?<p role="status">Your copy is on the review file. <a href={"/authority-service/review#case="+id}>View timestamped receipt</a>. Later edits in Homeschool will stay private.</p>:<>
      <label>Choose the authority request<select value={id} disabled={busy} onChange={e=>setId(e.target.value)}>
        <option value="">Select a learner and request</option>
        {rows.map(r=><option key={r.id} value={r.id}>{[r.authority,r.learner,r.focus,r.state==="asked"?"Follow-up":r.due].filter(Boolean).join(" · ")}</option>)}
      </select></label>
      {id&&<Compose key={id} id={id} source={source} busy={busy} lock={setBusy} finish={()=>setDone(true)}/>}
    </>}
  </dialog>;
}

function Compose({id,source,busy,lock,finish}:{id:string;source:Source;busy:boolean;lock:(v:boolean)=>void;finish:()=>void}){
  const [review,setReview]=useState<Review>();
  const [people,setPeople]=useState<Person[]>([]);
  const [learner,setLearner]=useState("");
  const [error,setError]=useState("");
  const [proof,setProof]=useState<Proof>();
  const [start,setStart]=useState("");
  const [end,setEnd]=useState("");
  const [checked,setChecked]=useState<string[]>([]);
  const pending=useRef(false);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    let active=true;
    void Promise.all([read<Review>("read",id),read<Person[]>("learners",id)]).then(([r,p])=>{
      if(!active)return;
      if(!eligible(r)||(r.id&&r.id!==id))throw new ReviewError(changed);
      setPeople(p.filter(x=>!source.learner||x.id===source.learner));
      setReview(r);
    }).catch(()=>{if(active)setError(changed)});
    return ()=>{active=false};
  },[id,source.learner]);
  useEffect(()=>{if(proof)heading.current?.focus()},[proof]);
  if(!review)return <p role="status">{error||"Checking your request…"}</p>;
  const request=review.events.filter(e=>e.action==="request").sort((a,b)=>b.version-a.version)[0]?.data;
  const reply=review.state==="asked";
  const question=review.events.find(e=>e.version===review.version&&e.action==="question");
  const rows=choices(source,learner).filter(x=>(!start||x.date>=start)&&(!end||x.date<=end));
  const label=people.find(p=>p.id===learner)?.label;
  async function preview(form:HTMLFormElement){
    if(pending.current)return;
    pending.current=true;lock(true);setError("");
    try{
      const fd=new FormData(form);
      const note=withNotes(fd,String(fd.get("statement")??"").trim());
      const statement=start||end ? "Selected period: "+(start||"earliest loaded")+" to "+(end||"latest loaded")+"\n"+note : note;
      if(reply?statement.length>1200:statement.length>2000)throw new ReviewError(reply?"Shorten your reply to 1,200 characters including dates.":"Shorten your statement to fit the 2,000 character limit including dates.");
      const selected=rows.filter(x=>checked.includes(x.id));
      if(!note||!label||!selected.length||selected.length>4)throw new ReviewError("Choose one to four items and add your statement.");
      const files:EvidenceFile[]=[],samples:Proof["samples"]=[];
      for(const x of selected){
        const opts=fd.getAll(x.id).map(String);
        if(source.report)files.push(await prepareFile(new File([new Uint8Array(source.report.bytes)],"record.pdf",{type:"application/pdf"})));
        let photo=0;
        if(x.path&&opts.includes("photo")){
          if(/^(?:\/|\w+:)|\.\./.test(x.path))throw new ReviewError("This photo cannot be attached. Choose another.");
          const {data,error}=await supabase.storage.from("evidence").download(x.path);
          if(error||!data)throw new ReviewError("Photo unavailable. Retry or deselect it.");
          photo=files.push(await prepareFile(new File([data],"photo",{type:data.type})));
        }
        const work=sample(x,opts,photo);
        if(work.title.length>150||work.body.length>1800)throw new ReviewError("An example exceeds 150 title or 1,800 text characters. Reduce the selection or use a report.");
        samples.push(work);
      }
      if(JSON.stringify(files).length>2950000)throw new ReviewError("Choose fewer photos to fit the combined attachment limit.");
      if(selected.some(x=>x.id!=="report"&&!x.updatedAt))throw new ReviewError("A source has no saved version. Refresh My Portfolio before sharing.");
      setProof({sources:selected.map(x=>({id:x.id,updatedAt:x.updatedAt})),key:crypto.randomUUID(),statement,samples,files});
    }catch(e){setError(e instanceof ReviewError?e.message:"Unable to prepare this copy. Check the attachments.")}
    finally{pending.current=false;lock(false)}
  }
  async function submit(version:number,p:Proof){
    if(pending.current)return;
    pending.current=true;lock(true);setError("");
    try{
      if(!(await read<Person[]>("learners",id)).some(x=>x.id===learner&&x.label===label))throw new ReviewError(changed);
      const {error}=await supabase.rpc("authority_review_share",{
        p_enrolment_id:id,p_version:version,p_key:p.key,p_child:learner,p_sources:p.sources,
        p_statement:p.statement,p_samples:p.samples,p_files:p.files
      });
      if(error){
        if(["42501","PT409","23505"].includes(error.code))throw new ReviewError(changed);
        throw error;
      }
      if(liveBackend)void fetch("/api/authority-service/notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:p.key}),keepalive:true}).catch(()=>{});
      finish();
    }catch(e){setError(e instanceof ReviewError?e.message:"Submission unconfirmed. Check the review file before retrying.")}
    finally{pending.current=false;lock(false)}
  }
  return <>
    <section><strong>{review.authority} · {review.learner}</strong><p>{request?.focus}{!reply&&" · Due "+request?.due}</p>{reply?question?.data.text:request?.prompt}</section>
    <form hidden={!!proof} onSubmit={e=>{e.preventDefault();void preview(e.currentTarget)}}>
      <Checklist review={review}/>
      <fieldset disabled={busy}>
        <label>Matching Homeschool learner<select required value={learner} onChange={e=>{setLearner(e.target.value);setChecked([])}}>
          <option value="">Choose the same child</option>{people.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
        </select></label>
        {!people.length&&<p>This selection has no verified connection to the request. You can also <a href={"/authority-service/review#case="+id}>respond directly in Governance</a>.</p>}
        {learner&&<div key={learner}>
          {source.report?<p>The entire PDF, including any reflections and images in it, will be shared. Maximum 1 MB. For larger reports, use fewer photos or select individual entries in My Portfolio.</p>:<>
            <p>Choose up to four individual examples from the loaded portfolio and calendar. Shared activities with other learners are excluded. Changing dates clears selections.</p>
            <div className={s.range}><label>From<input type="date" value={start} max={end} onChange={e=>{setStart(e.target.value);setChecked([])}}/></label>
            <label>To<input type="date" value={end} min={start} onChange={e=>{setEnd(e.target.value);setChecked([])}}/></label></div></>}
          {!rows.length&&<p>No individual examples in this period.</p>}
          {rows.map(x=><article key={x.id}>
            <label><input type="checkbox" checked={checked.includes(x.id)} disabled={checked.length>=4&&!checked.includes(x.id)}
              onChange={e=>setChecked(e.target.checked?[...checked,x.id]:checked.filter(k=>k!==x.id))}/>
              {x.title} · {isCalendarSample(x.kind)?x.kind:x.date+" · "+x.kind}</label>
            {checked.includes(x.id)&&<><p>{x.body}</p>
              {x.area&&<label><input name={x.id} value="area" type="checkbox"/>Curriculum · {x.area}</label>}
              {x.parent&&<label><input name={x.id} value="parent" type="checkbox"/>Include parent reflection</label>}
              {x.student&&<label><input name={x.id} value="student" type="checkbox"/>Include student reflection</label>}
              {x.path&&<label><input name={x.id} value="photo" type="checkbox"/>Include evidence photo</label>}
            </>}
          </article>)}
          <label>{reply?"Your reply":"Your statement for the officer"}<textarea name="statement" required maxLength={reply?1200:2000} rows={3}/></label>
          <Reflections review={review}/>
          <button type="submit" disabled={!checked.length}>Preview submission</button>
        </div>}
      </fieldset>
    </form>
    {proof&&<form onSubmit={e=>{e.preventDefault();void submit(review.version,proof)}}>
      <h3 ref={heading} tabIndex={-1}>What the officer will receive</h3>
      {proof.samples.some(x=>isCalendarSample(x.body))&&<p>Calendar entries show the planned date. A check-off records when you ticked the activity, without confirming attendance or hours.</p>}
      <Checklist review={review} draft={proof}/><p>{proof.statement}</p>
      {proof.samples.map((x,i)=><article key={i}><strong>{x.title} · {isCalendarSample(x.body)?"Planned ":""}{x.observed_on}</strong><p>{x.body}</p></article>)}
      {proof.files.map((f,i)=>f.kind==="png"?<Image key={i} unoptimized src={"data:image/png;base64,"+f.content} width={480} height={360} alt={"Attached photo "+(i+1)}/>:<a key={i} target="_blank" rel="noopener noreferrer" href={source.report?.url}>Open the entire PDF to check every page</a>)}
      <label><input type="checkbox" required/>I confirm {label} is {review.learner} and I want to send this copy to {review.authority}. Later edits will not update it.</label>
      <button type="button" disabled={busy} onClick={()=>{setProof(undefined);setError("")}}>Edit selection</button>
      <button type="submit" disabled={busy}>Send to authority</button>
    </form>}
    {busy&&<p role="status">Please wait…</p>}
    {error&&<p role="alert">{error}</p>}
  </>;
}
