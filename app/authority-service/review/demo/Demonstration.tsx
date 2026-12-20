"use client";
import {useState} from "react";
import {learners,officers,scenes,snapshot} from "./scenario";
import s from "./demo.module.css";

const chapters=["Registration","Evidence","Intervention","Renewal"];
const prompts=[
 "Pause after submission and open the dashboard. Which decisions should remain with a registrar, and what should an officer check first?",
 "The family chooses a single sample. What evidence would your officers need to make a fair finding without seeing the rest of the journal?",
 "The officer changes the format of the requested evidence. How should a revised deadline and a family response affect escalation?",
 "Compare the renewal with the initial application. Which completed checks should carry forward, and which should the registrar repeat?"
];
const start=snapshot(0);
export default function Demonstration(){
 const [step,move]=useState(0);
 const [tour,guide]=useState(false);
 const [owner,filter]=useState(-1);
 const [selected,select]=useState<number|null>(null);
 const [reset,confirm]=useState(false);
 const data=snapshot(step);
 const scene=scenes[step];
 const current=scene&&data.cases[scene.id];
 const chosen=selected===null?null:data.cases[selected];
 function showTour(value:boolean){
  guide(value);confirm(false);select(null);filter(-1);
  window.scrollTo(0,0);
 }
 function advance(n:number){
  move(n);showTour(true);
 }
 const metrics=[
  ["Families",learners.length,learners.length],["Cases needing action",data.open,start.open],
  ["Registrar decisions due",data.decisions,start.decisions],["Open interventions",data.interventions,start.interventions],
  ["Renewals in progress",data.renewals,start.renewals]
 ] as const;
 return <main className={s.page} data-tour={tour}>
  <header><strong>MyLearna <span>Governance</span></strong>
   <div className={s.links}>
    <button onClick={()=>confirm(!reset)}>Reset demo</button>
    <a href="/authority-service/review/demo/tasmania">Tasmania pilot</a>
    <a href="/authority-service/review">Exit demo</a>
   </div>
  </header>
  {reset&&<section className={s.confirm} role="group" aria-label="Reset demonstration">
   <strong>Return all fictional cases to the start?</strong>
   <button onClick={()=>{move(0);showTour(false)}}>Reset all cases</button>
   <button onClick={()=>confirm(false)}>Cancel</button>
  </section>}
  <div className={s.hero}>
   <div>
    <small>FICTIONAL DEMONSTRATION &nbsp; / &nbsp; APRIL 2027</small>
    <h1>Harbour District Education Authority</h1>
    <p>All actions are simulated. No messages are sent. Leaving or reloading clears your changes.</p>
   </div>
   {!tour&&<button className={s.start} onClick={()=>showTour(true)}>{!scene?"See results":step?"Resume walkthrough":"Start walkthrough"} →</button>}
   {tour&&<button className={s.start} onClick={()=>showTour(false)}>Executive dashboard</button>}
  </div>
  <dl className={s.metrics} aria-label="Authority totals">{metrics.map(([name,n,before])=><div key={name}>
   <dt>{name}</dt><dd>{n}{n!==before&&<small>{n>before?"+":""}{n-before} since start</small>}</dd>
  </div>)}</dl>
  {tour?<div className={s.grid}>
   <section className={s.panel} aria-live="polite">
    {scene?<><div className={s.row}><small>STEP {step+1} OF {scenes.length} · {scene.date.toUpperCase()}</small>
     <b className={s.tag}>{scene.role==="Officer"?officers[current.officer]+" · ":""}{scene.role}</b></div>
     <h2>{scene.title}</h2>
     <strong>{current.name} · {current.status}</strong>
     <p>Starting point · {current.note}</p>
     <blockquote>{scene.detail}</blockquote>
     <details key={scene.id}><summary>Presenter prompt</summary><p>{prompts[scene.id]}</p></details>
     <div className={s.row}><button disabled={step===0} onClick={()=>advance(step-1)}>Back</button>
      <button className={s.primary} onClick={()=>advance(step+1)}>{scene.action} →</button></div>
    </>:<>
     <small>BRIEFING SUMMARY · 21 APR 2027</small><h2>Four families completed their next step</h2>
     <p>Cases needing action fell from {start.open} to {data.open}. The registrar made two decisions. Officers reviewed one evidence submission and resolved one intervention.</p>
     <p>The remaining work covers an application, an evidence request and a renewal. Open the dashboard and select an officer to see who is responsible.</p>
     <blockquote>These are simulated outcomes. The exercise demonstrates how responsibilities pass between people. It does not establish compliance or measure service performance.</blockquote>
     <div className={s.row}><button onClick={()=>advance(step-1)}>Back</button>
      <button className={s.primary} onClick={()=>showTour(false)}>Review remaining work →</button></div>
    </>}
   </section>
   <aside className={s.panel}><small>GUIDED CASES</small>
    {chapters.map((name,i)=>{
     const index=scenes.findIndex(v=>v.id===i);
     const done=step>index&&scene?.id!==i;
     return <div key={name} className={s.chapter} aria-current={scene?.id===i?"step":undefined}>
      <b>{done?"✓":i+1}</b><div><strong>{name}</strong><p>{learners[i].name} · {data.cases[i].status}</p></div></div>
    })}
    <p>{step} of {scenes.length} actions complete</p><progress max={scenes.length} value={step}/>
   </aside>
  </div>:<div className={s.grid}>
   <section className={s.panel}>
    <div className={s.row}><h2>Family register</h2>
     <select aria-label="Filter by officer" value={owner} onChange={e=>{filter(Number(e.target.value));select(null)}}>
      <option value={-1}>All officers</option>{officers.map((o,i)=><option key={o} value={i}>{o}</option>)}
     </select></div>
    {chosen?<><button className={s.back} onClick={()=>select(null)}>← Back to register</button>
     <h2>{chosen.name}</h2><strong>{chosen.status} · {officers[chosen.officer]}</strong>
     <p>Starting position</p><blockquote>{chosen.note}</blockquote>
     <h3>Demonstration history</h3>
     {!chosen.events.length&&<p>No actions yet for this family.</p>}
     {chosen.events.map(e=><p key={e.event}>{e.date} · {e.role} · {e.event}</p>)}
    </>:data.cases.filter(c=>owner===-1||owner===c.officer).sort((a,b)=>Number(a.status==="Current")-Number(b.status==="Current")).map(c=>
     <button key={c.id} className={s.case} onClick={()=>select(c.id)}>
      <strong>{c.name}</strong><span>{officers[c.officer]}</span>
      <b className={s.tag} data-done={c.status==="Current"}>{c.status}</b>
     </button>)}
   </section>
   <aside className={s.panel}>
    <h2>Officer workload</h2><p>Cases needing action across each officer’s families, including work awaiting a family or registrar.</p>
    {data.workload.map((o,i)=><button className={s.bar} key={o.name} aria-pressed={owner===i} onClick={()=>{filter(owner===i?-1:i);select(null)}}>
     <span className={s.row}><strong>{o.name}</strong><span>{o.open} of {o.total}</span></span>
     <progress max={o.total} value={o.open}/>
    </button>)}
    <h3>Briefing route</h3><p>Follow four families from first application through evidence review, intervention and renewal. Switch back here at any step.</p>
    <button className={s.back} onClick={()=>showTour(true)}>{step===scenes.length?"Review results":"Walkthrough · "+step+" of "+scenes.length+" actions"} →</button>
   </aside>
  </div>}
  {step>0&&<details className={s.panel}><summary>Simulation activity · {step} actions</summary>
   {scenes.slice(0,step).reverse().map(e=><p key={e.event}>{e.date} · {learners[e.id].name} · {e.role} · {e.event}</p>)}
  </details>}
 </main>;
}
