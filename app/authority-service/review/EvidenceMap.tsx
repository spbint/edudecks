"use client";
import {useEffect,useRef,useState} from "react";
import {LearningTimeline} from "./LearningTimeline";
import {liveBackend} from "@/lib/authority-enrolment/review-backend";
import type {ReviewAction} from "../workspace";
import type {Guide} from "../family";
import {description} from "../pathways";
import {coverageByArea,disciplines,periodIssue,exclude,fingerprint,packet,rank,type Picked,type Source} from "../evidenceMap";
import {requirements,coverage,withNotes,Reflections} from "./Requirements";
import type {Review} from "./ReviewDesk";
import s from "./review.module.css";
import c from "./evidenceMap.module.css";

type Props={action:ReviewAction;id:string;back:()=>void;record:()=>void};
type DraftBody={chosen:Source[];statement?:string;parentNote?:string;studentNote?:string};
type Saved={stamp:string|null;savedAt:string|null;body?:DraftBody|null};
type Context={draft?:Saved;linked:boolean;today:string;guide:Guide|null;review:Review;entries:Source[];prior:string[];token:unknown};

export function EvidenceMap(props:Props){
 const {action,id,back,record}=props;
 const [data,load]=useState<Context>();
 const [failed,fail]=useState(false);
 const [attempt,retry]=useState(0);
 useEffect(()=>{
  let epoch=0;
  async function read(){
   const key=++epoch;
   load(undefined);fail(false);
   if(document.hidden)return;
   try{
    const r=await action("evidence-map",{id});
    if(epoch!==key)return;
    if(r.error||!r.data)throw Error();
    load(r.data as Context);
   }catch{if(epoch===key)fail(true)}
  }
  void read();
  document.addEventListener("visibilitychange",read);
  return ()=>{epoch++;document.removeEventListener("visibilitychange",read)};
 },[id,action,attempt]);
 return <div className={s.stack}>
  <div className={s.title}><h1>Evidence map</h1><button className={s.link} onClick={back}>Back to family dashboard</button></div>
  {failed?<p role="alert">Could not verify this portfolio. <button className={s.link} onClick={()=>retry(n=>n+1)}>Retry</button></p>:
   !data?<p role="status">Checking your connection and the current request…</p>:
   !data.linked?<div className={s.card}><h2>Connect a Homeschool learner</h2>
    <p>A verified connection is required before opening individual work samples.</p>
    <button className={s.primary} onClick={record}>Check learner connection</button></div>:
   <Builder {...props} data={data} reload={()=>retry(n=>n+1)}/>}
 </div>;
}

function Builder({data,action,id,record,reload}:Props&{data:Context;reload:()=>void}){
 const {review:r,entries,guide,prior,today}=data;
 const [saved,store]=useState<Saved>(data.draft??{stamp:null,savedAt:null});
 const [notice,say]=useState("");
 const initial=data.draft?.body;
 const valid=initial?.chosen.every(x=>entries.some(e=>e.id===x.id&&e.updated_at===x.updated_at&&
  e.observed_on===x.observed_on&&!exclude(e,today,requirements(r)??{},prior,r.events.flatMap(v=>v.data.samples??[]))));
 const stale=!!data.draft?.stamp&&!valid;
 const [chosen,pick]=useState<Picked[]>(()=>valid&&initial?initial.chosen.map(x=>({...x,areas:[]})):[]);
 const initialText=valid && initial ? initial : undefined;
 const [preview,show]=useState<ReturnType<typeof packet>>();
 const [continuing,setContinuing]=useState(false);
 const purposes=(guide?.variants[continuing&&guide.profile==="AU-QLD"?"true":"default"]??[])
  .flatMap(v=>v.status==="required"&&v.reuse?[v.reuse]:[]);
 const [notes,setNotes]=useState([initialText?.statement,initialText?.parentNote?.trim()&&"Parent reflection: "+initialText.parentNote.trim(),initialText?.studentNote?.trim()&&"Learner reflection: "+initialText.studentNote.trim()].filter(Boolean).join("\n\n"));
 const [query,search]=useState("");
 const [problem,warn]=useState("");
 const [busy,lock]=useState(false);
 const [receipt,save]=useState<number>();
 const key=useRef(""),pending=useRef(false),copy=useRef<HTMLDivElement>(null);
 const req=requirements(r);
 const request=r.events.filter(e=>e.action==="request").sort((a,b)=>b.version-a.version)[0]?.data;
 const question=r.state==="asked"?r.events.at(-1)?.data.text:undefined;
 const focus=[request?.focus,question].filter(Boolean).join(" ");
 const sent=r.events.flatMap(e=>e.data.samples??[]);
 const open=["waiting","asked"].includes(r.state);
 const limit=r.state==="asked"?1200:2000;
 const areas=guide?.projection.coverage??[];
 const exempt=areas.filter(x=>x.status==="outside").map(x=>x.area);
 const ranked=entries.map(x=>({x,reason:exclude(x,today,req??{},prior,sent),...rank(x,focus,exempt)}))
  .sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||b.score-a.score||b.x.observed_on.localeCompare(a.x.observed_on));
 const available=ranked.filter(a=>!a.reason).map(a=>a.x);
 const byArea=coverageByArea(areas,chosen,sent.filter(x=>!periodIssue(x,today,req??{})),available);
 const rows=coverage(r,preview??{samples:chosen,statement:notes});
 async function persist(mode:"save"|"discard",form?:HTMLFormElement){
  if(pending.current)return;
  if(mode==="discard"&&!window.confirm("Delete the private draft and clear current edits?"))return;
  const values=form?new FormData(form):null;
  const body=values?{
   chosen:chosen.map(({id,updated_at,observed_on,title,body})=>({id,updated_at,observed_on,title,body})),
   statement:String(values.get("statement")??""),parentNote:String(values.get("parentNote")??""),
   studentNote:String(values.get("studentNote")??"")
  }:undefined;
  if(body&&!body.chosen.length&&![body.statement,body.parentNote,body.studentNote].some(v=>v.trim())){
   say("Choose an observation or add some text before saving.");return
  }
  pending.current=true;lock(true);say("");
  try{
   const result=await action("portfolio-draft",{id,mode,body,stamp:saved.stamp,token:data.token});
   if(result.error?.code==="PT409"){say("The draft or case changed elsewhere. Reopen the portfolio to review the latest copy.");return}
   if(result.error||!result.data)throw Error();
   if(mode==="discard"){reload();return}
   store(result.data as Saved);
   say("Private draft saved. Nothing was shared.");
  }catch{say("Could not verify the save. Reopen the portfolio before trying again.")}
  finally{pending.current=false;lock(false)}
 }
 function change(x:Picked,values:Partial<Picked>){
  pick(chosen.map(item=>item.id===x.id?{...item,...values}:item));
 }
 function prepare(form:FormData){
  const note=String(form.get("statement")??"").trim();
  const draft=packet(chosen,withNotes(form,note),form.has("labels"),purposes,form.has("purposes"));
  if(!note||draft.samples.some(x=>!x.body||!x.title))return warn("Include a statement, title and observation for each example.");
  if(draft.samples.some(x=>periodIssue(x,today,req??{})))return warn("Use an observation from the requested period.");
 const unique=new Set([...sent,...draft.samples].map(fingerprint));
  if(unique.size!==new Set(sent.map(fingerprint)).size+chosen.length)return warn("Remove a repeated observation before continuing.");
  if(draft.statement.length>limit)return warn("Shorten your statement, labels and reflections to "+limit+" characters.");
  key.current=crypto.randomUUID();warn("");show(draft);
 }
 async function share(){
  if(!preview||!open||pending.current)return;
  pending.current=true;lock(true);warn("");
  try{
   const res=await action("share-map",{id,confirm:true,stamp:saved.stamp,token:data.token,key:key.current,...preview});
   const version=(res.data as {version?:number}|null)?.version;
   if(res.error||version!==r.version+1)throw Error();
   save(version);show(undefined);
   if(liveBackend)void fetch("/api/authority-service/notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:key.current}),keepalive:true}).catch(()=>{});
  }catch{warn("Submission could not be confirmed. Check the evidence record for a receipt before preparing a new copy.")}
  finally{lock(false)}
 }
 function download(){
  if(!copy.current)return;
  // Only the rendered, escaped submission is exported. No script or portfolio metadata.
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><title>Learning portfolio</title><style>body{font:16px/1.55 system-ui;max-width:44rem;margin:2rem auto;padding:1rem;color:#162147}p{white-space:pre-wrap;overflow-wrap:anywhere}article{border-top:1px solid #ddd;margin-top:2rem;break-inside:avoid}</style><body>'+copy.current.innerHTML+'</body></html>';
  const url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="learning-portfolio.html";a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 if(stale)return <section className={s.card}>
  <h2>Saved selection needs review</h2><p role="alert">The connection, request or source entries changed. This draft cannot be shared.</p>
  <button className={s.secondary} disabled={busy} onClick={reload}>Check again</button>
  <button className={s.link} disabled={busy} onClick={()=>void persist("discard")}>Discard outdated draft</button>
  <p role="status">{notice}</p>
 </section>;
 if(receipt)return <section className={s.card}><h2>Portfolio received · Revision {receipt}</h2>
  <p>Awaiting authority review. If you spot an error, open the receipt and request a correction.</p><button className={s.primary} onClick={record}>View submission receipt</button></section>;
 return <>
  <div className={s.card}><h2>{r.learner} · {r.authority}</h2>
   <p>Fictional records only. Save privately before leaving. On return, recheck area labels and purposes and confirm sharing separately.</p>
   {request?<><h3>{request.focus}</h3><p style={{whiteSpace:"pre-line"}}>{request.prompt}</p>
   {question&&<p>Follow-up · {question}</p>}</>:<p>No evidence request on file. You can prepare a private portfolio.</p>}
   {!open&&<p>Sharing is available only for an open evidence request or follow-up.</p>}
   <button className={s.link} onClick={record}>Open evidence record</button>
  </div>
  <fieldset style={{minWidth:0,border:0,padding:0,margin:0}} disabled={busy} className={c.private} hidden={!!preview}>
   <LearningTimeline key={id} rows={ranked} selected={chosen} add={sample=>pick([...chosen,sample])}/>
   <div className={c.grid}>
    <div className={s.stack}>
     <section className={s.card}><h2>Private portfolio · {available.length} eligible</h2>
      <p>Up to 40 recent individual samples. Keywords in titles and observations suggest learning areas. Check each suggestion, especially short descriptions.</p>
      <small>Reflections and photos from your journal stay private. Planned activities and reports need separate review.</small>
      <label>Filter by topic, title or keyword<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
      {entries.length>0&&!ranked.some(({x,hits})=>[x.title,x.body,...hits.map(h=>h.area)].join(" ").toLowerCase().includes(query.toLowerCase().trim()))&&<p>No matches. <button className={s.link} onClick={()=>search("")}>Clear filter</button></p>}
      {!entries.length&&<p>No eligible portfolio entries returned. Add an individual observation in <a href="/my-portfolio">My Portfolio</a>.</p>}
      {ranked.filter(({x,hits})=>[x.title,x.body,...hits.map(h=>h.area)].join(" ").toLowerCase().includes(query.toLowerCase().trim())).map(({x,hits,brief,reason,overlap,related})=>{
       const included=chosen.some(a=>a.id===x.id);
       return <article key={x.id} className={c.row}>
        <strong>{x.title}</strong><small>{x.observed_on}</small>
        {reason?<small>{reason}</small>:<>
         {(overlap.length>0||related.length>0)&&<strong className={c.good}>Possible focus match · {[...overlap,...related.map(h=>h.area)].join(", ")}</strong>}
         {hits.map(h=><small key={h.area}>{h.area} · {h.found.join(", ")}</small>)}
         {!hits.length&&<small>No area suggested. You can add your own labels.</small>}
         {brief&&<small className={c.alert}>Brief observation. Consider explaining the learner’s strategy and result.</small>}
         <button className={s.secondary} disabled={included||chosen.length>=4} onClick={()=>pick([...chosen,{...x,areas:hits.map(h=>h.area)}])}>
          {included?"In draft":"Add to draft"}</button>
        </>}
        <details><summary>Read observation</summary><p>{x.body}</p></details>
       </article>;
      })}
     </section>
    </div>
    <div className={s.stack}>
     <section className={s.card}><h2>Gaps and next steps</h2>
      {rows.length?rows.map(row=><p key={row.label}><strong>{row.met?"Included":"Outstanding"}</strong> · {row.label}</p>):
       <p>No structured checklist. Compare your examples with the officer’s wording.</p>}
      {rows.some(row=>!row.met)&&<p>Add dated observations for missing examples and complete requested reflections below. The officer decides whether the response is sufficient.</p>}
      <small>Includes this draft and responses in the current review. A sample spanning multiple subjects counts once. Check files manually.</small>
      {focus&&chosen.length>0&&!chosen.some(x=>{const a=rank(x,focus,exempt);return a.related.length||a.overlap.length})&&
       <p>Explain how the selected work addresses the focus. No matching terms were found.</p>}
      {guide?.projection.arrangements.map(x=><p key={description(x)}>Approved in preview · {description(x)} · Review {x.review}</p>)}
      {byArea.length>0?<><h3>Learning areas if selected for review</h3>
       <small>Missing means no matching term in these samples. It does not establish a breach.</small>
       {byArea.map(x=><div key={x.area} className={c.row}><strong>{x.area}</strong>
        <small>{x.state==="exempt"?"Exempt · No gap":x.state==="selected"?x.count+" selected":x.state==="submitted"?"Possible match already submitted":
         x.state==="suggested"?x.suggested+" possible matches":x.state==="confirm"?"Confirm with authority":"No match · "+x.idea}</small>
        {x.state==="suggested"&&<button className={s.link} onClick={()=>search(x.area)}>Find examples</button>}
       </div>)}</>:<p>Area labels are optional planning aids. No jurisdiction-specific area checklist applies to this preview.</p>}
      {guide&&guide.variants.default.length>0&&<details><summary>{guide.name} · Separate checks</summary>
       <p>Examples alone cannot verify these items. Check the family dashboard for context.</p>
       {guide.variants.default.map(x=><p key={x.label}>{x.label} · {x.status==="optional"?"Optional":x.status==="review"?"Confirm applicability":"Review separately"}</p>)}</details>}
     </section>
     <form className={s.card} onInput={e=>{
      const form=new FormData(e.currentTarget);
      setNotes(withNotes(form,String(form.get("statement")??"")));
     }} onSubmit={e=>{e.preventDefault();prepare(new FormData(e.currentTarget))}}>
      <h2>Selected work · {chosen.length} of 4</h2>
      <p>Edit the copies to remove identifying or unrelated details. Your originals stay unchanged.</p>
      {guide?.profile==="AU-QLD"&&<label className={s.check}>
       <input type="checkbox" checked={continuing} onChange={e=>{setContinuing(e.target.checked);pick(chosen.map(x=>({...x,purposes:[]})))}}/>
       Continuing the program next year · updates draft choices only</label>}
      {!!purposes.length&&<p>Link one example to several purposes. This is supporting context only. Check the period and permitted assessment method separately. A linked example still counts once.</p>}
      {chosen.map((x,i)=><div key={x.id} className={c.row}>
       <strong>Example {i+1} · {x.observed_on}</strong>
       <label>Title<input required maxLength={150} value={x.title} onChange={e=>change(x,{title:e.target.value})}/></label>
       <label>Observation<textarea rows={5} required maxLength={1800} value={x.body} onChange={e=>change(x,{body:e.target.value})}/></label>
       <div className={c.areas}>{disciplines.filter(([area])=>!exempt.includes(area)).map(([area])=>
        <label key={area}><input type="checkbox" checked={x.areas.includes(area)} onChange={e=>change(x,{areas:e.target.checked?[...x.areas,area]:x.areas.filter(a=>a!==area)})}/>{area}</label>)}</div>
       {!!purposes.length&&<fieldset><legend>Supporting purposes</legend>{purposes.map(label=>
        <label key={label} className={s.check}><input type="checkbox" checked={x.purposes?.includes(label)??false}
         onChange={e=>change(x,{purposes:e.target.checked?[...(x.purposes??[]),label]:x.purposes?.filter(v=>v!==label)})}/>{label}</label>)}</fieldset>}
       <button className={s.link} type="button" onClick={()=>pick(chosen.filter(y=>y.id!==x.id))}>Remove example</button>
      </div>)}
      <label>What does the work demonstrate?<textarea rows={4} name="statement" defaultValue={initialText?.statement} required maxLength={limit}/></label>
      <Reflections review={r} initial={initialText}/>
      <label className={s.check}><input type="checkbox" name="labels"/>Include selected learning area labels in the statement</label>
      {!!purposes.length&&<label className={s.check}><input type="checkbox" name="purposes"/>Include selected purposes in the statement. Otherwise they stay in this draft.</label>}
      {problem&&<p role="alert">{problem}</p>}
      <p>Save the selected copies, statement and reflections privately. Checkboxes and consent are never saved.</p>
      {saved.savedAt&&<small>Last saved {new Date(saved.savedAt).toLocaleString("en-AU",{timeZone:"Australia/Hobart"})} Hobart</small>}
      <div className={s.actions}>
       <button type="button" className={s.secondary} onClick={e=>void persist("save",e.currentTarget.form!)}>Save private draft</button>
       {saved.stamp&&<button type="button" className={s.link} onClick={()=>void persist("discard")}>Discard saved draft</button>}
       <button className={s.primary} disabled={!chosen.length}>Preview portfolio</button>
      </div><p role="status">{notice}</p>
     </form>
    </div>
   </div>
  </fieldset>
  {preview&&<section className={c.copy}>
   <div ref={copy}><h2>Learning portfolio · Fictional preview</h2>
    <strong>{r.learner} · {r.authority}</strong><p>{preview.statement}</p>
    {preview.samples.map((x,i)=><article key={i}><h3>{i+1}. {x.title}</h3><small>{x.observed_on}</small><p>{x.body}</p></article>)}
   </div>
   <div className={s.actions}><button className={s.secondary} disabled={busy} onClick={()=>{show(undefined);warn("")}}>Edit draft</button>
    <button className={s.secondary} onClick={download}>Save printable HTML</button></div>
   {rows.map(row=><p key={row.label}>{row.met?"Included":"Outstanding"} · {row.label}</p>)}
   {open&&<form onSubmit={e=>{e.preventDefault();void share()}}>
    <p>The officer receives the statement and observations above. The system records the source references for verification. You cannot edit a submitted revision.</p>
    <label className={s.check}><input type="checkbox" required/>I approve sharing this copy with {r.authority}.</label>
    <button className={s.primary} disabled={busy||!!problem}>{busy?"Sending…":"Share selected evidence"}</button>
   </form>}
   {problem&&<p role="alert">{problem}</p>}
  </section>}
 </>;
}
