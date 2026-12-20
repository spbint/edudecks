"use client";
import {useEffect,useRef,useState} from "react";
import type {ReviewAction} from "../workspace";
import {verifiedBytes} from "../correspondence";
import {prepareFile,ReviewError,type EvidenceFile} from "./shareFiles";
import {kinds,methods,commands,description,setsPeriod,nextDay,submission,type Learner,type EventRow,type RecordView} from "../pathways";
import s from "./review.module.css";

const stamp=(at:string)=>new Date(at).toLocaleString("en-AU");
function Decision({record,op,send,cancel}:{record:RecordView;op:string;send:(form:FormData)=>void;cancel:()=>void}){
 const [kind,choose]=useState("alternative");
 const [ongoing,extend]=useState(false);
 const [review,date]=useState("");
 return <form className={s.stack} onSubmit={e=>{e.preventDefault();send(new FormData(e.currentTarget))}}>
  {op==="request"&&<>
   <label>Type of request<select name="kind" value={kind} onChange={e=>choose(e.target.value)}>
    {Object.entries(kinds).filter(([k])=>k!=="area"||record.areas).map(([k,v])=><option key={k} value={k}>{v}</option>)}
   </select></label>
   {kind==="area"?<label>Learning area (at least one must remain)
    <select name="area">{record.areas?.map(a=><option key={a}>{a}</option>)}</select></label>:
    <label>Proposed approach<select key={kind} name="method">{methods[kind].map(method=>
     <option value={method} key={method}>{description({method})}</option>)}</select></label>}
   <label>Requested duration<select name="duration"><option value="temporary">Temporary</option><option value="ongoing">Ongoing with review</option></select></label>
  </>}
  {op==="delegate"&&<label>Days the assigned officer may decide this request (1–30)<input name="days" type="number" min={1} max={30} required/></label>}
  {setsPeriod(op)&&<>
   <p>Starts today ({record.today} in {record.zone}). A review reminder leaves the arrangement in place until it ends.</p>
   <label>Next review<input type="date" name="review" required min={nextDay(record.today)} onChange={e=>date(e.target.value)}/></label>
   <label><input type="checkbox" name="ongoing" checked={ongoing} onChange={e=>extend(e.target.checked)}/> Ongoing with no fixed end date</label>
   {!ongoing&&<label>Last day covered<input name="until" type="date" required min={review||nextDay(record.today)}/></label>}
  </>}
  <label>{record.role==="guardian"?"Explain the learner’s needs and supporting evidence":"Reasons shared with the family"} (8–1,600 characters)
   <textarea name="reason" rows={4} minLength={8} maxLength={1600} required/></label>
  {(op==="request"||op==="appeal")&&(record.areas?<p>Describe the impact on learning. Leave out diagnoses and medical or specialist certificates.</p>:
   <label>Optional fictional supporting evidence (PDF or image, up to 640 KiB after conversion)
    <input name="file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp"/></label>)}
  <div className={s.actions}><button className={s.primary}>{commands[op]}</button>
   <button type="button" className={s.link} onClick={cancel}>Cancel</button></div>
 </form>;
}

export function Pathways({action,initialId}:{action:ReviewAction;initialId?:string}){
 const target=useRef(initialId);
 const [list,show]=useState<Learner[]>([]);
 const [record,open]=useState<RecordView>();
 const [edit,select]=useState<{op:string;id?:number}>();
 const [busy,setBusy]=useState(true);
 const [notice,say]=useState("");
 const epoch=useRef(0);
 async function run(op:string,id?:string,form?:FormData,event?:EventRow){
  const current=++epoch.current;
  setBusy(true);say("");
  try{
   const data:Record<string,unknown>=form?submission(form,op,record?.token,edit?.id):event?{seq:event.seq}:{};
   const file=form?.get("file");
   if(file instanceof File&&file.size){
    const prepared=await prepareFile(file);
    if(atob(prepared.content).length>655360)throw new ReviewError("Choose a smaller file.");
    data.file=prepared;
   }
   if(current!==epoch.current)return;
   const result=await action("pathways",{id,command:op,data});
   if(current!==epoch.current)return;
   if(result.error||!result.data)throw Error(result.error?.code);
   if(event){
    const doc=result.data as EvidenceFile;
    if(!event.digest||doc.digest!==event.digest||event.kind!==doc.kind)throw Error();
    const bytes=await verifiedBytes(doc.content,event.digest);
    if(current!==epoch.current)return;
    const url=URL.createObjectURL(new Blob([bytes],{type:"application/octet-stream"}));
    const a=document.createElement("a");a.href=url;a.download="support-"+event.seq+"."+doc.kind;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    return;
   }
   select(undefined);
   if(op==="list"){
    const learners=(result.data as {items:Learner[]}).items;
    show(learners);open(undefined);
    const learner=learners.find(x=>x.id===target.current);
    target.current=undefined;
    if(learner?.profile)void run("read",learner.id);
   }
   else open(result.data as RecordView);
   if(form)say("Saved. The learner’s preview has been recalculated.");
  }catch(err){
   if(current!==epoch.current)return;
   if(err instanceof ReviewError){say(err.message);return}
   open(undefined);show([]);select(undefined);
   say(err instanceof Error&&err.message==="PT409"?"Refresh and check for a changed record, an overlapping request or the seven-area limit.":"Unable to confirm this action. Refresh and check access and history before retrying.");
  }finally{if(current===epoch.current)setBusy(false)}
 }
 useEffect(()=>{
  function refresh(){
   epoch.current++;open(undefined);show([]);select(undefined);say("");
   if(!document.hidden)void run("list");
  }
  refresh();document.addEventListener("visibilitychange",refresh);
  return ()=>{epoch.current++;document.removeEventListener("visibilitychange",refresh)};
  // Recheck access whenever the workspace becomes visible.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[action]);
 const row=list.find(x=>x.id===record?.id);
 const writable=record?.phase==="open";
 const editor=(id?:number)=>record&&edit&&edit.id===id&&<Decision key={edit.op} op={edit.op} record={record}
   send={form=>void run(edit.op,record.id,form)} cancel={()=>select(undefined)}/>;
 return <fieldset className={s.stack} style={{border:0,minWidth:0,padding:0}} disabled={busy}>
  <div className={s.card}>
   <button className={s.link} onClick={()=>void run("list")}>{record?"All learners":"Refresh learners"}</button>
   <h2>{row?.name??"Exemptions & adjustments"}</h2>
   <p>Protected preview · Fictional information only. Decisions here do not change registration or statutory duties.</p>
   <div role="status">{busy?"Updating…":notice}</div>
   {!record&&!busy&&!notice&&!list.length&&<p>No active enrolments available.</p>}
   {!record&&list.map(x=><p key={x.id}><button disabled={!x.profile} className={s.secondary} onClick={()=>void run("read",x.id)}>{x.name} · {x.authority}</button>
    {" "}{x.profile?x.profile+" · "+x.waiting+" awaiting decision · "+x.due+" due for review":"A registrar must map a current jurisdiction first."}</p>)}
   {record&&<>
    <p>{row?.authority} · {record.profile} · {record.role} · {record.today} ({record.zone})</p>
    <h3>Current arrangements</h3>
    {!record.projection.arrangements.length&&<p>No current approvals.</p>}
    {record.projection.arrangements.map(d=><p key={description(d)}>{description(d)} · Review {d.review} · {d.until?"Through "+d.until:"Ongoing"}</p>)}
    {record.areas?<details open><summary>Learning areas if selected for review</summary>
     <ul>{record.projection.coverage.map(c=><li key={c.area}>{c.area} — {c.status==="outside"?"Exempt":c.status}</li>)}</ul>
    </details>:<p>Support arrangements leave all learning requirements in place.</p>}
    {!writable?<p>Read only while registration is {record.phase}.</p>:record.role==="guardian"&&
     (editor()||<button className={s.primary} onClick={()=>select({op:"request"})}>New request</button>)}
   </>}
  </div>
  {record?.items.map(item=><article className={s.card} key={item.id}>
   <h3>#{item.id} · {description(item.history[0].details)} · {item.state.replace("_"," ")}</h3>
   {item.delegated&&<p>Decision delegated to the assigned officer.</p>}
   {item.state==="appealed"&&<p>Internal reconsideration requires an independent registrar. Any external appeal must be lodged separately.</p>}
   <ol>{item.history.map(e=><li key={e.seq}>
    <strong>{commands[e.action]}</strong> · {e.role} · {stamp(e.at)}
    {e.details.duration&&<div>{kinds[e.details.kind!]} · {e.details.duration}</div>}
    {e.details.expires&&<div>Delegation deadline {stamp(e.details.expires)}</div>}
    {e.details.review&&<div>{e.details.from} – {e.details.until??"ongoing"} · Review {e.details.review}</div>}
    <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{e.reason}</p>
    {e.actor&&<details><summary>Audit details</summary>{e.actor}{e.delegate&&<div>Assigned to {e.delegate}</div>}</details>}
    {e.kind&&<button className={s.link} onClick={()=>void run("file",record.id,undefined,e)}>Download supporting {e.kind.toUpperCase()}</button>}
   </li>)}</ol>
   {writable&&(editor(item.id)||<div className={s.actions}>{item.actions.map(op=>
    <button className={s.secondary} key={op} onClick={()=>select({op,id:item.id})}>{commands[op]}</button>)}</div>)}
  </article>)}
 </fieldset>;
}
