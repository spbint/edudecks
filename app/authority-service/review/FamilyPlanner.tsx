"use client";
import {useState} from "react";
import {agenda,calendar,shift} from "../planner";
import type {FamilyData,Destination} from "../family";
import c from "./planner.module.css";

const format=(day:string)=>new Date(day+"T00:00:00Z").toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const tabs=["All actions","Overdue","Next 7 days","Later","No date"];
export function FamilyPlanner({data,navigate}:{data:FamilyData;navigate:(to:Destination,id:string)=>void}){
 const [learner,choose]=useState(""),[tab,filter]=useState(0);
 if(data.role!=="guardian")return null;
 const end=shift(data.today,7);
 const available=!learner||data.items.some(item=>item.file.id===learner);
 const rows=agenda(data).filter(x=>!learner||x.id===learner);
 const group=(date?:string|null)=>!date?4:date<data.today?1:date<end?2:3;
 const shown=rows.filter(x=>!tab||group(x.date)===tab);
 const dated=shown.filter(x=>x.date);
 function download(){
  const url=URL.createObjectURL(new Blob([calendar(dated,new Date())],{type:"text/calendar;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="mylearna-family.ics";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }
 return <section className={c.panel} aria-label="Family planner">
  <div className={c.head}><div><small>FAMILY PLANNER</small><h2>What needs attention?</h2>
  <p>{format(data.today)} · Record dates use UTC</p></div>
  <label>Show actions for<select value={learner} onChange={e=>choose(e.target.value)}>
   <option value="">All learners</option>
   {!available&&<option disabled value={learner}>Previous selection unavailable</option>}
   {data.items.map(({file:f})=><option key={f.id} value={f.id}>{f.name} · {f.authority} · {f.id.slice(0,8)}</option>)}
  </select></label></div>
  <div className={c.tabs} role="group" aria-label="Time range">
   {tabs.map((label,i)=><button type="button" key={label} aria-pressed={i===tab} onClick={()=>filter(i)}>{label} <b>{i?rows.filter(x=>group(x.date)===i).length:rows.length}</b></button>)}
  </div>
  <div className={c.body} aria-live="polite">
   {tab===2&&<p>Including today through {format(shift(end,-1))}</p>}
   {!available?<p role="alert">This learner is no longer available. Choose another learner or all learners.</p>:!shown.length&&<p>No actions in this view.</p>}
   {shown.map((x,i)=><div key={x.id+"-"+i}><button type="button" className={c.item} onClick={()=>navigate(x.to,x.id)}>
    <span className={x.rank===0?c.late:c.date}>{x.date?<><b>{x.expiry?"Expiry · ":""}{x.rank===0?"Overdue":x.rank===1?"Today":x.expiry?"Upcoming":"Due"}</b>{format(x.date)}</>:"No date"}</span>
    <span><strong>{x.label}</strong><small>{x.name} · {x.authority} · {x.id.slice(0,8)}</small></span><span aria-hidden="true">→</span>
   </button>
    {x.to==="queue"&&<button type="button" className={c.prepare} onClick={()=>navigate("mapping",x.id)}>
     Choose portfolio evidence for {x.name} · {x.authority} · {x.id.slice(0,8)}
    </button>}
   </div>)}
  </div>
  <div className={c.foot}><button type="button" disabled={!dated.length} onClick={download}>Download calendar ({dated.length})</button>
   <small>Only dated actions in this view. Names and record IDs are omitted. Import once to avoid duplicates. Dates won’t sync.</small></div>
 </section>;
}
