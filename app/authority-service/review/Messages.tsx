"use client";
import {useEffect,useRef,useState} from "react";
import {templates,dueText,indexThread,verifiedBytes,type Entry,type Thread,type CaseRow} from "../correspondence";
import type {ReviewAction} from "../workspace";
import {prepareFile,ReviewError,type EvidenceFile} from "./shareFiles";
import s from "./review.module.css";
import a from "./overview.module.css";
import c from "./messages.module.css";

type Inbox={items:CaseRow[];today:string};
type Draft={body:string;nonce:string;file?:EvidenceFile;target?:string;due?:string};
const stamp=(value:string)=>new Date(value).toLocaleString("en-AU",{dateStyle:"medium",timeStyle:"short"});
const label=(e:Entry)=>e.capacity==="guardian"?"Guardian":"Case officer";

function Composer({row,note,staff,reply,save,close,busy,today,correction}:{correction?:number;row:CaseRow;note:boolean;staff:boolean;reply?:Entry;
 save:(draft:Draft)=>void;close:()=>void;busy:boolean;today:string}){
 const prefix=correction?"Correction requested for revision "+correction+".\n\n":"";
 const [text,write]=useState("");
 const [draft,preview]=useState<Draft|null>(null);
 const [error,warn]=useState("");
 const [working,work]=useState(false);
 const recipient=staff?"guardian":"case officer";
 async function prepare(form:HTMLFormElement){
  const fields=new FormData(form);
  work(true);warn("");
  try{
   if(!text.trim())throw new ReviewError("Write a message first.");
   const result:Draft={body:prefix+text.trim(),nonce:crypto.randomUUID()};
   if(!note){
    if(reply)result.target=reply.id;
    if(fields.get("due"))result.due=String(fields.get("due"));
    const file=fields.get("file");
    if(file instanceof File&&file.name){
     if(!file.size)throw new ReviewError("Choose a non-empty attachment.");
     if(file.type==="application/pdf"&&file.size>655360)throw new ReviewError("Choose a PDF up to 640 KiB.");
     result.file=await prepareFile(file);
    }
   }
   preview(result);
  }catch(e){warn(e instanceof ReviewError?e.message:"Could not prepare this file. Choose another.")}
  finally{work(false)}
 }
 return <section className={s.card+" "+(note?c.internal:"")}>
  <h2>{note?"Officer note · private":reply?"Reply to "+recipient:"Message to "+recipient}</h2>
  <p>{row.name} · {row.authority} · {row.id.slice(0,8)}</p>
  {note&&<p>Only the assigned officer and future officers assigned to this case can see this note.</p>}
  {reply&&<blockquote className={c.quote}>{reply.body}</blockquote>}
  <form hidden={!!draft} onSubmit={ev=>{ev.preventDefault();void prepare(ev.currentTarget)}}>
   <fieldset disabled={busy||working}>
    {staff&&!note&&<label>Correspondence template
     <select defaultValue="" onChange={ev=>{write(t=>t+templates[Number(ev.target.value)][1]);ev.target.value=""}}>
      <option disabled value="">Insert wording</option>
      {templates.map(([title],i)=><option key={title} value={i}>{title}</option>)}
     </select></label>}
    {correction&&<p>{prefix} Explain which detail needs changing and what it should say. You can check your message before sending.</p>}
    <label>{note?"Private note":"Message"}<textarea rows={6} required maxLength={4000-prefix.length} value={text} onChange={ev=>write(ev.target.value)}/></label>
    {!note&&<><label>Optional attachment · one PDF up to 640 KiB or photo up to 8 MiB
     <input type="file" name="file" accept="application/pdf,image/png,image/webp,image/jpeg"/></label>
     {staff&&<label>Request a reply by (optional, UTC, within 365 days)<input name="due" type="date" min={today}/></label>}</>}
    {error&&<p role="alert">{error}</p>}
    <div className={s.actions}><button className={s.primary}>{working?"Preparing…":"Preview"}</button>
     <button className={s.link} type="button" onClick={close}>Discard</button></div>
   </fieldset>
  </form>
  {draft&&<><p className={c.body}>{draft.body}</p>
   {draft.file&&<p>Attached · {draft.file.kind.toUpperCase()} · {Math.ceil(draft.file.content.length*0.75/1024)} KiB</p>}
   {draft.due&&<p>Reply requested by {draft.due} UTC</p>}
   <small>This entry will remain in the case history.</small>
   <div className={s.actions}><button className={s.primary} disabled={busy} onClick={()=>save(draft)}>
    {note?"Save private note":"Send to "+recipient}</button>
    <button className={s.link} disabled={busy} onClick={()=>preview(null)}>Edit</button></div></>}
 </section>
}

function Conversation({action,row,back,staff,correction}:{correction?:number;action:ReviewAction;row:CaseRow;back:()=>void;staff:boolean}){
 const [thread,set]=useState<Thread|null>(null);
 const [busy,lock]=useState(false);
 const [notice,say]=useState("");
 const [mode,show]=useState("shared");
 const [compose,edit]=useState<{reply?:Entry;correction?:number}|null>(null);
 const gate=useRef(false);
 const alive=useRef(false);
 async function run(command:string,details:object={},file?:Entry){
  if(gate.current)return;
  gate.current=true;lock(true);say("");
  try{
   const res=await action("correspondence",{id:row.id,command,details:{...details,assignment:thread?.assignment}});
   if(!alive.current)return;
   if(res.error){
    if(["22023","22008","22007"].includes(res.error.code)){say("Check the attachment, message and reply date before retrying.");return}
    throw Error();
   }
   if(file){
    const data=res.data as EvidenceFile;
    if(!file.digest||data.kind!==file.kind)throw Error();
    const bytes=await verifiedBytes(data.content,file.digest);
    if(!alive.current)return;
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([bytes],{type:"application/octet-stream"}));
    link.download="case-"+file.id+"."+file.kind;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    return;
   }
   const result=res.data as Thread;
   if(result.role!==(staff?"officer":"guardian"))throw Error();
   set(result);
   if(command!=="read"){
    edit(null);say(command==="note"?"Private note saved.":command==="ack"?"Receipt acknowledged.":"Delivered to the case inbox.");
   }
  }catch{set(null);edit(null);say("Could not verify this conversation. Refresh and check the history before sending again.")}
  finally{gate.current=false;lock(false)}
 }
 useEffect(()=>{
  alive.current=true;void run("read");
  return ()=>{alive.current=false};
  // The parent keys this workspace by case.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{
  if(compose)return;
  const refresh=()=>{if(!document.hidden)void run("read")};
  const timer=setInterval(refresh,60000);
  document.addEventListener("visibilitychange",refresh);
  return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 });
 const history=thread?.history||[];
 const {acks,sent,answered}=indexThread(history);
 const entries=history.filter(e=>mode==="audit"||(mode==="notes"?e.operation==="note":e.operation==="send"));
 const start=(reply?:Entry)=>{say("");edit({reply})};
 return <div className={s.stack}>
  <div className={s.title}><div><h1>{row.name}</h1><p>{row.authority} · {row.id.slice(0,8)}</p></div>
   {!compose&&<div className={s.actions}><button className={s.link} onClick={back}>All conversations</button>
    <button disabled={busy} className={s.link} onClick={()=>void run("read")}>Refresh</button></div>}</div>
  {notice&&<p className={s.note} role="status">{notice}</p>}
  {!thread&&busy&&<p role="status">Loading conversation…</p>}
  {thread&&(compose?<Composer correction={compose.correction} row={row} note={mode==="notes"} staff={staff} reply={compose.reply} busy={busy}
   today={thread.today} close={()=>edit(null)} save={draft=>void run(mode==="notes"?"note":"send",draft)}/>:<>
   {staff&&<nav className={a.tabs} aria-label="Conversation sections">
    {[["shared","Shared messages"],["notes","Private notes"],["audit","Audit history"]].map(([key,title])=>
     <button key={key} aria-pressed={mode===key} onClick={()=>{show(key);say("")}}>{title}</button>)}
   </nav>}
   {!staff&&<p role="status">Case inbox · {entries.length} messages · {entries.filter(e=>acks.has(e.id)).length} acknowledged. In-app messages only. No email or SMS.</p>}
   {mode!=="audit"&&<div className={s.actions}>
    {!staff&&correction&&<button disabled={busy} className={s.secondary} onClick={()=>{say("");edit({correction})}}>Write correction for revision {correction}</button>}<button disabled={busy} className={s.primary} onClick={()=>start()}>
    {mode==="notes"?"New private note":"New message"}</button></div>}
   {!entries.length&&<p>No entries yet.</p>}
   {entries.map(e=>{
    const original=e.target?sent.get(e.target):undefined;
    const receipt=acks.get(e.id);
    const incoming=thread.role!==e.capacity;
    return <article key={e.id} className={s.card+" "+(e.operation==="note"?c.internal:"")}>
     <h2>{e.operation==="note"?"Private officer note":label(e)+(e.operation==="ack"?" acknowledged receipt":original?" replied":"")}</h2>
     <small>{stamp(e.occurred)}{e.operation==="send"?" · Delivered in Governance":""}</small>
     {original&&<blockquote className={c.quote}>{original.body}</blockquote>}
     {e.body&&<p className={c.body}>{e.body}</p>}
     {e.kind&&<button disabled={busy} className={s.link} onClick={()=>void run("file",{target:e.id},e)}>Download {e.kind.toUpperCase()} · unscanned</button>}
     {e.due&&<p><strong>{answered.has(e.id)?"Reply received":dueText(e.due,thread.today)}</strong></p>}
     {e.operation==="send"&&<p>{receipt?"Acknowledged · "+stamp(receipt.occurred):"Awaiting acknowledgement"}</p>}
     {mode==="shared"&&incoming&&<div className={s.actions}>
      <button disabled={busy} className={s.secondary} onClick={()=>start(e)}>Reply</button>
      {!receipt&&<button disabled={busy} className={s.link} onClick={()=>void run("ack",{nonce:crypto.randomUUID(),target:e.id})}>Acknowledge receipt</button>}
     </div>}
     {mode==="audit"&&<small>Event {e.id} · Actor {e.actor} · Assignment {e.assignment} · {e.occurred}
      {e.target&&" · References "+e.target}{e.digest&&" · SHA-256 "+e.digest}</small>}
    </article>
   })}
  </>)}
 </div>
}

export function Messages({action,staff,initialId,correction}:{correction?:number;action:ReviewAction;staff:boolean;initialId?:string}){
 const target=useRef(initialId);
 const [data,set]=useState<Inbox|null>(null);
 const [selected,choose]=useState<CaseRow|null>(null);
 const [failed,fail]=useState(false);
 const [version,retry]=useState(0);
 const [query,search]=useState("");
 useEffect(()=>{
  if(selected)return;
  let epoch=0;
  async function refresh(){
   const key=++epoch;
   if(document.hidden){set(null);return}
   try{
    const res=await action("correspondence",{command:"list"});
    if(key!==epoch)return;
    if(res.error||!res.data)throw Error();
    const inbox=res.data as Inbox;
    set(inbox);fail(false);
    if(target.current){
     choose(inbox.items.find(row=>row.id===target.current)??null);
     target.current=undefined;
    }
   }catch{if(key===epoch){set(null);fail(true)}}
  }
  void refresh();
  const timer=setInterval(refresh,60000);
  document.addEventListener("visibilitychange",refresh);
  return ()=>{epoch++;clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[selected,action,version]);
 if(selected)return <Conversation correction={!staff&&selected.id===initialId?correction:undefined} key={selected.id} row={selected} action={action} staff={staff} back={()=>{set(null);choose(null)}}/>;
 const rows=data?.items.filter(r=>[r.name,r.authority,r.id.slice(0,8)].join(" ").toLowerCase().includes(query.trim().toLowerCase()))||[];
 return <>
  <div className={s.title}><div><h1>Messages</h1><p>Fictional records only · In-app delivery · No email or SMS</p></div>
   <button className={s.link} onClick={()=>retry(n=>n+1)}>Refresh</button></div>
  {!data?(failed?<p role="alert">Inbox unavailable. Refresh to retry.</p>:<p role="status">Loading messages…</p>):<>
   <dl className={a.metrics}>{Object.entries({"Conversations":rows.length,"To acknowledge":rows.reduce((n,r)=>n+r.unacknowledged,0),
    "Overdue cases":rows.filter(r=>r.nextDue&&r.nextDue<data.today).length,"Awaiting replies":rows.reduce((n,r)=>n+r.waiting,0)})
    .map(([key,n])=><div key={key}><dt>{key}</dt><dd>{n}</dd></div>)}</dl>
   <section className={s.card}><label>Find a learner, authority or file reference<input type="search" value={query} onChange={ev=>search(ev.target.value)}/></label>
    {!rows.length&&<p>{query?"No matches.":staff?"Conversations appear for active enrolments assigned to you.":"Accept an enrolment invitation to start a conversation."}</p>}
    {rows.map(r=><button key={r.id} className={c.row} onClick={()=>choose(r)}>
     <strong>{r.name} · {r.id.slice(0,8)}</strong><span>{r.authority} · {r.latest?stamp(r.latest):"Start conversation"}</span>
     {r.nextDue&&<strong>{dueText(r.nextDue,data.today)}</strong>}
     {!!r.unacknowledged&&<span>{r.unacknowledged} to acknowledge</span>}
     {!!r.waiting&&<span>Awaiting replies · {r.waiting}</span>}
    </button>)}
   </section>
  </>}
 </>;
}
