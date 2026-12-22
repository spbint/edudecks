"use client";
import {useState,useRef} from "react";
import type {FileSummary} from "../registration";
import c from "./planner.module.css";

const sections=[
 ["progress","Progress since the last plan"],
 ["educators","Educators and their responsibilities"],
 ["goals","Learning goals and activities"],
 ["support","Resources and adjustments"],
 ["review","How progress will be reviewed"],
 ["documents","Documents requested by your authority and their status"]
];
type Props={file:FileSummary;renew:boolean;plan:string;update:(value:string)=>void};
export function PlanBuilder({file,renew,plan,update}:Props){
 const [fields,set]=useState<Record<string,string>>({});
 const [notice,say]=useState("");
 const generation=useRef(0);
 const [problem,warn]=useState("");
 const change=(key:string,value:string)=>{generation.current++;set({...fields,[key]:value});say("");warn("")};
 const parts=sections.filter(([key])=>renew||key!=="progress");
 const dates=fields.start||fields.end;
 const error=dates&&(!fields.start||!fields.end||fields.start>fields.end)?"Enter both proposed dates with the end on or after the start.":"";
 const text=[dates&&"Proposed period · "+fields.start+" to "+fields.end,
  ...parts.map(([key,label])=>fields[key]?.trim()&&label+"\n"+fields[key].trim()),
  fields.declaration&&"Declaration status · "+fields.declaration].filter(Boolean).join("\n\n");
 const hasContent=parts.some(([key])=>fields[key]?.trim());
 async function restore(fileToOpen:File){
  const attempt=++generation.current;
  warn("");say("");
  try{
   if(fileToOpen.size>100000)throw Error();
   const saved=JSON.parse(await fileToOpen.text());
   if(attempt!==generation.current)return;
   if(saved?.format!=="mylearna-plan-1"||saved.id!==file.id||saved.version!==file.version||saved.renew!==renew||
      !saved.fields||typeof saved.fields!=="object"||Array.isArray(saved.fields))throw Error();
   const restored:Record<string,string>={};
   for(const [key,value] of Object.entries(saved.fields)){
    if(typeof value!=="string"||value.length>2000)throw Error();
    if(key==="start"||key==="end"){
     if(value&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||new Date(value).toISOString().slice(0,10)!==value))throw Error();
    }else if(!parts.some(([name])=>name===key))throw Error();
    restored[key]=value;
   }
   if(!parts.some(([key])=>restored[key]?.trim()))throw Error();
   if(Object.values(fields).some(Boolean)&&!window.confirm("Replace the current planning fields? The shared response will stay unchanged."))return;
   set(restored);say("Planning fields restored. Recheck every section and declaration status before copying to the response.");
  }catch{if(attempt===generation.current)warn("Cannot restore this copy. Choose a MyLearna recovery file for this learner and registration revision.")}
 }
 function download(recovery=false){
  const contents=["MyLearna · Private working copy · Fictional records only",file.name+" · "+file.authority,
    renew?"Renewal":"Application",file.expiry&&"Current expiry · "+file.expiry,
    text,"No submission, signature or approval. Attachments are excluded."].filter(Boolean).join("\n\n");
  const copy=JSON.stringify({format:"mylearna-plan-1",id:file.id,version:file.version,renew,
   fields:Object.fromEntries(Object.entries(fields).filter(([key])=>key!=="declaration"))},null,2);
  const url=URL.createObjectURL(new Blob([recovery?copy:contents],{type:recovery?"application/json":"text/plain;charset=utf-8"}));
  const link=document.createElement("a");link.download=recovery?"mylearna-plan-recovery.json":"mylearna-working-copy.txt";link.href=url;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 return <details className={c.panel} style={{padding:16}}>
  <summary style={{cursor:"pointer",fontWeight:700}}>Build a {renew?"renewal":"learning"} plan for {file.name}</summary>
  <p>Optional workspace · Use fictional details. These fields clear when you leave. Download a private copy to keep your work. Check the authority’s own forms and declarations.</p>
  <p>To resume later, save a recovery file before switching tabs. It includes the case ID and plan fields. Keep it private. Declaration status and the shared response are excluded.</p>
  <label>Restore a recovery file<input type="file" accept=".json,application/json" onChange={e=>{
   const input=e.currentTarget,selected=input.files?.[0];input.value="";if(selected)void restore(selected);
  }}/></label>
  {problem&&<p role="alert">{problem}</p>}
  <div onKeyDown={e=>{if(e.key==="Enter"&&e.target instanceof HTMLInputElement)e.preventDefault()}}>
   {["start","end"].map(key=><label key={key}>Proposed {key} date<input type="date" value={fields[key]??""} aria-invalid={!!error} onChange={e=>change(key,e.target.value)}/></label>)}
   {error&&<p role="alert">{error}</p>}
   {parts.map(([key,label])=><label key={key}>{label}<textarea rows={2} maxLength={2000} value={fields[key]??""} onChange={e=>change(key,e.target.value)}/></label>)}
   <label>Declaration status<select value={fields.declaration??""} onChange={e=>change("declaration",e.target.value)}>
    <option value="">Leave out</option><option>Check with authority</option><option>Awaiting signature</option><option>Completed separately</option>
   </select></label>
  </div>
  <h3>Review working copy</h3>
  <p style={{whiteSpace:"pre-wrap"}}>{text||"Add a section above to preview your plan."}</p>
  <p>{text.length} of 2,400 characters for the shared response. {text.length>2400?"Shorten your plan before copying.":""} Later edits here will not update the copied response.</p>
  <div className={c.tabs}>
   <button type="button" disabled={!hasContent||!!error} onClick={()=>download()}>Download private copy</button>
   <button type="button" disabled={!hasContent} onClick={()=>download(true)}>Save recovery file</button>
   <button type="button" disabled={!hasContent||!!error||text.length>2400} onClick={()=>{
    if(plan.trim()&&plan!==text&&!window.confirm("Replace the response below with this working copy?"))return;
    update(text);say("Copied to the response. Review it below before submitting. Nothing has been sent.");
   }}>Copy to response</button>
  </div>
  <p role="status">{notice}</p>
 </details>;
}
