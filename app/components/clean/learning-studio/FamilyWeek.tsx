"use client";
import {useState,useRef,useEffect,useMemo} from "react";
import {week,comparison,type Destination,type LearnerRef,type Snapshot} from "./week";
import {offset} from "./cycles";
import c from "./week.module.css";

type Props={initialOpen?:boolean;people:LearnerRef[];load:(id:string)=>Promise<Snapshot>;open:(target:Destination)=>void};
function localDay(){
 const d=new Date();
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
export default function FamilyWeek({initialOpen,people,load,open}:Props){
 const [rows,setRows]=useState<(LearnerRef&Snapshot)[]>([]);
 const [mode,setMode]=useState<"closed"|"loading"|"open">("closed");
 const [today,setToday]=useState("");
 const [filter,choose]=useState("All");
 const generation=useRef(0);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
  if(initialOpen)void refresh();
  return ()=>{generation.current++};
 },[initialOpen]);
 function close(){generation.current++;setRows([]);setMode("closed");choose("All")}
 async function refresh(){
  const key=++generation.current;
  setRows([]);setMode("loading");choose("All");
  const next:typeof rows=[];
  let position=0;
  async function worker(){
   while(position<people.length&&key===generation.current){
    const index=position++;
    const person=people[index];
   const result=await load(person.id).catch(()=>({evidence:null,cycles:null}));
   if(key!==generation.current)return;
    next[index]={...person,...result};
   }
  }
  await Promise.all(Array.from({length:Math.min(3,people.length)},worker));
  if(key!==generation.current)return;
  setToday(localDay());setRows(next);setMode("open");
  requestAnimationFrame(()=>heading.current?.focus());
 }
 const cards=useMemo(()=>rows.map(row=>({...row,...week(row,today)})),[rows,today]);
 if(!people.length)return null;
 const filters=[
  {label:"All",matches:cards},
  {label:"Support",matches:cards.filter(x=>x.support)},
  {label:"Review due",matches:cards.filter(x=>x.reviews.length)},
  {label:"Check next",matches:cards.filter(x=>x.checks.length||x.revisit.some(y=>y.mixed))}
 ];
 const visible=filters.find(f=>f.label===filter)?.matches??cards;
 const partial=cards.some(x=>!x.evidence||!x.cycles);
 function go(target:Destination){close();open(target)}
 return <section className={c.week} aria-label="Family learning dashboard">
  <div className={c.top}>
   <div><small>MYLEARNA · FAMILY OVERVIEW</small>
    <h2 tabIndex={-1} ref={heading}>This week’s learning</h2>
    {mode==="open"&&<span>{today} to {offset(today,6)} · {cards.length} {cards.length===1?"learner":"learners"}</span>}
   </div>
   <div>{mode!=="loading"&&<button type="button" className={c.primary} onClick={refresh}>{mode==="closed"?"View family dashboard":"Refresh overview"}</button>}
    {mode!=="closed"&&<button type="button" onClick={close}>Close overview</button>}</div>
  </div>
  {mode==="loading"&&<p role="status">Checking goals and review dates…</p>}
  {mode==="open"&&<>
   <p>Snapshot of recent individual observations, saved assessments and your private plans. Refresh after changes. Opening a learner clears unsaved studio drafts.</p>
   {partial&&<p role="alert">Some records could not be loaded. Counts are incomplete. Refresh or check each learner before planning.</p>}
   <div className={c.filters}>{filters.map(f=><button type="button" key={f.label} aria-pressed={filter===f.label} onClick={()=>choose(f.label)}>{f.label} · {f.matches.length}</button>)}</div>
   {!visible.length&&<p role="status">No matches in the available records.</p>}
   <div className={c.grid}>{visible.map(x=>{
    const s=x.priority;
    return <section key={x.id} className={c.card} aria-label={x.name+" overview"}>
     <h3>{x.name}</h3>
     {!x.cycles&&<p>Private plans unavailable.</p>}
     {!x.evidence&&<p>Curriculum records unavailable.</p>}
     {x.evidence?.limited&&<p>Only the latest 250 records were checked.</p>}
     {x.reviews.map(p=><div className={c.due} key={p.id}>
       <strong>{p.due<today?"Overdue":p.due===today?"Due today":"Review due"} · {p.due}</strong>
       <button type="button" onClick={()=>go({learner:x.id,goal:p.goal,plan:p.id})}>Review {p.title}</button>
     </div>)}
     {x.checks.map(({plan:p,suggested})=><p key={p.id}>Suggested check · {suggested} · {p.title}
       <button type="button" onClick={()=>go({learner:x.id,goal:p.goal,plan:p.id})}>{suggested===today?"Record follow-up":"View plan"}</button></p>)}
     {s?<><small>{s.mixed?"COMPARE EVIDENCE":s.support?"SUPPORT TO TRY":s.strong?"EXTEND A STRENGTH":"CHECK AGAIN"} · {s.subject}</small>
      <h4>{s.title}</h4><p>{s.reason||"Check the skill again using a similar example."}</p>
      <p>{s.activity}</p>
      <button className={c.primary} type="button" onClick={()=>go({learner:x.id,goal:s.id})}>Open goal for {x.name}</button></>:
      x.evidence&&<p>Start with one familiar task. Record how much help was needed before deciding what to practise.</p>}
     {x.evidence&&<details><summary>Strengths ({x.strengths.length}) · Revisit ({x.revisit.length})</summary>
       {[...x.revisit,...x.strengths].map(g=><div className={c.line} key={g.id}><strong>{g.mixed?"Compare":g.strong?"Strength":"Revisit"} · {g.subject}</strong>
        <p>{g.reason}</p><button type="button" onClick={()=>go({learner:x.id,goal:g.id})}>{g.title}</button></div>)}
       {!x.revisit.length&&!x.strengths.length&&<p>Too little evidence for a pattern.</p>}
     </details>}
     {!!x.cycles?.length&&<details><summary>Compare intervention cycles ({x.cycles.length})</summary>
       <p>Correct responses from baseline to latest check. Changes alone cannot establish what caused them.</p>
       {x.cycles.map(p=>{
        const scores=comparison(p,x.cycles??[]);
        return <div key={p.id} className={c.line}><strong>{p.title} · {p.outcome||"Active"}</strong>
         <p>{p.measure}</p><p>{p.started} · {scores.now}</p>
         <p>{scores.before?"Previous cycle from "+scores.previousStart+" · "+scores.before:"No earlier comparable cycle."}</p>
         <button type="button" onClick={()=>go({learner:x.id,goal:p.goal,plan:p.id})}>Open cycle from {p.started}</button></div>;
       })}
     </details>}
    </section>;
   })}</div>
   <details><summary>How priorities are chosen</summary>
    <p>Review dates come from plans. A follow-up is suggested seven days after baseline or the last check, unless a review is already due this week. They are optional.</p>
    <p>We use the last two days with help recorded in 28 days. Repeated prompts or a developing assessment suggest practice. Two independent days or a secure or strong assessment suggest extension. Conflicting signals call for another check. Missing records never count as low attainment.</p>
    <p>Each comparison uses the same learner, goal, measure and attempt count. Weekly activities are suggestions. Keep any access tools the learner needs.</p>
   </details>
  </>}
 </section>
}
