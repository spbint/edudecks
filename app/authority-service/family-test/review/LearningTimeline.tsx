"use client";
import {useState} from "react";
import type {Source,Picked} from "../evidenceMap";
import shared from "../family.module.css";
import c from "./timeline.module.css";

type Row={x:Source;reason:string;hits:{area:string}[]};
const date=(value:string,month=false)=>new Date(value+"T00:00:00Z").toLocaleDateString("en-AU",{day:month?undefined:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
export function LearningTimeline({rows,selected,add}:{rows:Row[];selected:Picked[];add:(sample:Picked)=>void}){
 const [area,setArea]=useState(""),[query,setQuery]=useState(""),[month,setMonth]=useState(""),[filter,setFilter]=useState("");
 const [pair,compare]=useState<string[]>([]);
 const sorted=[...rows].sort((a,b)=>b.x.observed_on.localeCompare(a.x.observed_on)||a.x.title.localeCompare(b.x.title));
 const months=[...new Set(sorted.map(r=>r.x.observed_on.slice(0,7)))];
 const areas=[...new Set(rows.flatMap(r=>r.hits.map(h=>h.area)))].sort();
 const included=(x:Source)=>selected.some(y=>y.id===x.id);
 const shown=sorted.filter(({x,hits,reason})=>x.observed_on.startsWith(month)&&(!area||hits.some(h=>h.area===area))&&
  (x.title+" "+x.body).toLowerCase().includes(query.trim().toLowerCase())&&
  (!filter||(filter==="selected"?included(x):filter==="eligible"?!reason:!!reason)));
 const comparing=sorted.filter(({x})=>pair.includes(x.id)).reverse();
 const clear=()=>{setQuery("");setMonth("");setArea("");setFilter("")};
 return <section className={shared.card} aria-label="Learning timeline">
  <header className={c.head}><div><h2>Evidence timeline</h2></div><strong>{selected.length} of 4 in draft</strong></header>
  <div className={c.inner}>
   <p>Browse up to 40 recent samples. Learning areas are keyword suggestions. Comparing work and adding it to your draft won’t send it to anyone.</p>
   <div className={c.tools}>
    <label>Search observations<input type="search" placeholder="Title or keyword" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label>Learning area<select value={area} onChange={e=>setArea(e.target.value)}><option value="">All areas</option>{areas.map(a=><option key={a}>{a}</option>)}</select></label>
    <label>Month<select value={month} onChange={e=>setMonth(e.target.value)}><option value="">All months</option>{months.map(m=><option key={m} value={m}>{date(m+"-01",true)}</option>)}</select></label>
    <label>Draft status<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All samples</option><option value="eligible">Eligible</option><option value="selected">In draft</option><option value="excluded">Unavailable</option></select></label>
   </div>
   <div className={c.line}><span role="status">{shown.length} of {rows.length} samples</span><button type="button" onClick={clear}>Reset filters</button></div>
   {comparing.length>0&&<div className={c.compare}>
    <div className={c.line}><strong>{comparing.length===1?"Choose one more sample to compare":"Compare observations"}</strong><button type="button" onClick={()=>compare([])}>Clear comparison</button></div>
    <div className={c.pair}>{comparing.map(({x})=><article key={x.id}><small>{date(x.observed_on)}</small><h3>{x.title}</h3><p>{x.body}</p></article>)}</div>
   </div>}
   {!shown.length&&<p>{rows.length?"No samples match these filters.":"No observations are available for this learner."}</p>}
   <div className={c.stream}>{shown.map(({x,reason,hits},i)=>{
    const checked=pair.includes(x.id),picked=included(x);
    return <div key={x.id}>
     {shown[i-1]?.x.observed_on.slice(0,7)!==x.observed_on.slice(0,7)&&<h3>{date(x.observed_on,true)}</h3>}
     <article className={c.entry}>
      <time dateTime={x.observed_on}>{date(x.observed_on)}</time>
      <h4>{x.title}</h4>
      {!!hits.length&&<small>{hits.map(h=>h.area).join(" · ")}</small>}
      <p>{x.body}</p>
      <div className={c.line}>
       <label><input type="checkbox" aria-label={"Compare "+x.title} checked={checked} disabled={!checked&&pair.length>=2} onChange={()=>compare(checked?pair.filter(id=>id!==x.id):[...pair,x.id])}/> Compare</label>
       {reason?<span>{reason}</span>:<button data-primary type="button" disabled={picked||selected.length>=4} onClick={()=>add({...x,areas:hits.map(h=>h.area)})}>{picked?"In draft":selected.length>=4?"Draft full":"Add to draft"}</button>}
      </div>
     </article>
    </div>
   })}</div>
  </div>
 </section>
}
