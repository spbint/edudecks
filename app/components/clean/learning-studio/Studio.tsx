"use client";
import {useState,useRef,useEffect} from "react";
import {approaches,supports,assemble,timeline,validDay,type Goal,type Sample,type Observation} from "./model";
import {LearningPlans} from "./LearningPlans";
import type {CycleStore} from "./cycles";
import {Progress} from "./GoalProgress";
import {asLevel,assistance,activities,type Assistance} from "./progress";
import {TeachingIdea} from "./TeachingIdea";
import {StorySummary} from "./StorySummary";
import {Voice} from "./Voice";
import c from "./studio.module.css";

type Props={initialView?:"observe"|"story"|"plan"|"ilp"|"week";learnerId?:string;destination?:{goal:string;plan?:string};cycles:CycleStore;name:string;goals:Goal[];samples:Sample[];demo?:boolean;save:(note:Observation)=>Promise<void>};
const day=(value:string)=>new Date(value+"T12:00:00Z").toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
function localDay(){
 const date=new Date();
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
export default function Studio({initialView,learnerId,destination,cycles,name,goals,samples,save,demo}:Props){
 const [choice,pick]=useState(destination?.goal??goals[0]?.id??"");
 const [tab,open]=useState(destination?.plan||initialView==="ilp"?3:initialView==="story"?2:initialView==="observe"?1:0);
 const panel=useRef<HTMLElement>(null);
 useEffect(()=>{if(destination||(initialView&&initialView!=="week"))panel.current?.focus()},[destination,initialView]);
 const [level,setLevel]=useState<Assistance>();
 const [approvedSet,includeSummary]=useState("");
 const [pace,adjust]=useState(0);
 const [help,choose]=useState<string[]>([]);
 const [text,write]=useState(""),[date,setDate]=useState(localDay);
 const [report,include]=useState(false),[busy,lock]=useState(false),[listening,listen]=useState(false);
 const [message,say]=useState(""),[problem,warn]=useState("");
 const [from,start]=useState("1900-01-01"),[to,end]=useState(localDay);
 const [manual,select]=useState<string[]|null>(null);
 const [note,reflect]=useState("");
 const [preview,show]=useState<string|null>(null);
 const gate=useRef(false),heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(!choice&&goals[0])pick(goals[0].id)},[choice,goals]);
 const goal=goals.find(g=>g.id===choice);
 const rows=timeline(samples,choice,from,to);
 const selected=manual??assemble(rows);
 const chosen=rows.filter(x=>x.report&&selected.includes(x.id));
 const [approach,,prompt]=approaches[pace];
 const activity=activities(goal?.subject??"")[pace];
 const labels=chosen.filter(x=>x.level);
 const signature=JSON.stringify(chosen.map(x=>[x.id,x.level]));
 const summary=approvedSet===signature;
 const breakdown=Object.entries(assistance).map(([key,label])=>[label,labels.filter(x=>x.level===key).length] as const).filter(([,count])=>count);
 const invalid=!validDay(from)||!validDay(to)||from>to;
 const reset=()=>{select(null);includeSummary("");show(null);reflect("")};
 const switchTab=(i:number)=>{open(i);show(null);warn("");say("");requestAnimationFrame(()=>heading.current?.focus())};
 useEffect(()=>{
  if(!text&&!note)return;
  const leave=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=""};
  window.addEventListener("beforeunload",leave);
  return ()=>window.removeEventListener("beforeunload",leave);
 },[text,note]);
 async function record(){
  if(gate.current||!goal||listening)return;
  if(!validDay(date)||date>localDay()){warn("Choose today or an earlier observation date.");return}
  if(!text.trim()||text.length>1800){warn("Enter an observation of up to 1,800 characters.");return}
  gate.current=true;lock(true);warn("");say("");
  try{
   await save({goal:goal.id,date,text:text.trim(),report,level});
   write("");include(false);setLevel(undefined);includeSummary("");select(null);start("1900-01-01");end(localDay());
   say(demo?"Added to this fictional session only.": "Observation saved to the family portfolio. Check the timeline after it refreshes.");
  }catch{warn("The save could not be confirmed. Check the portfolio before retrying. Your text is still here.")}
  finally{gate.current=false;lock(false)}
 }
 const plans=<LearningPlans initialPlan={destination?.goal===choice?destination.plan:undefined} key={choice} store={cycles} name={name} today={localDay()} active={tab===3||!goal} goal={goal} demo={demo}
  strategy={activity+" "+help.join(", ")} disabled={busy||listening} visit={()=>switchTab(3)}/>;
 if(!goals.length)return <section ref={panel} tabIndex={-1} className={c.studio}><h2>Learning studio</h2><p>Choose a curriculum step to start an observation.</p><a href="/my-pathways">Open pathways</a>{plans}</section>;
 const story=goal?[
  "Learning story · "+name,goal.subject+" · "+goal.strand+" · "+goal.stage,goal.title,
  "Selected observations · "+chosen.length,
  summary&&labels.length>0&&"Help recorded in "+labels.length+" of "+chosen.length+" selected observations\n"+breakdown.map(([label,count])=>label+" · "+count).join("\n"),
  ...chosen.map(x=>day(x.date)+" · "+x.title+(summary&&x.level?" · "+assistance[x.level]:"")+"\n"+x.text),
  note.trim()&&"Family reflection\n"+note.trim(),
  "Next activity · "+approach+"\n"+activity,
  ...supports.filter(([label])=>help.includes(label)).map(([label,tip])=>label+" · "+tip),
  "Family working document · No assessment or statutory decision."
 ].filter(Boolean).join("\n\n"):"";
 function download(){
  const url=URL.createObjectURL(new Blob([story],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.download="learning-story.txt";a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 return <section ref={panel} tabIndex={-1} aria-label="Learning studio" className={c.studio}>
  <header><div><small>MYLEARNA · {demo?"FICTIONAL PREVIEW":"FAMILY WORKSPACE"}</small>
   <h2>{name}’s learning studio</h2></div>
   <label>Learning goal<select disabled={busy||listening} value={goal?choice:""} onChange={e=>{
    if((text||note)&&!window.confirm("Changing goals clears unsaved text and report selections. Continue?"))return;
    pick(e.target.value);write("");include(false);setLevel(undefined);includeSummary("");reset();adjust(0);choose([]);switchTab(0);
   }}>
    {!goal&&<option value="" disabled>Select a current goal</option>}
    {goals.map(g=><option key={g.id} value={g.id}>{g.subject} · {g.title}</option>)}
   </select></label>
  </header>
  {!goal?<><p>The previous goal is no longer available. Review the current options.</p>{plans}</>:<>
   <nav aria-label="Learning studio steps">{["Plan","Observe","Learning story","Individual plan"].map((label,i)=><button type="button" disabled={busy||listening} key={label} aria-pressed={tab===i} onClick={()=>switchTab(i)}>{i+1} · {label}</button>)}</nav>
   <div className={c.body}>
    {tab!==3&&<small>{goal.subject} / {goal.strand} / {goal.stage}</small>}
    <h3 ref={heading} tabIndex={-1}>{tab===3?"Individual learning plan":goal.title}</h3>
    {plans}
    {tab===0&&<>
     <p>{goal.description}</p>
     <details className={c.guide}><summary>First time here?</summary>
      <ol><li>Choose one goal and try the activity below.</li><li>Open Observe and record what happened. You decide whether to include the example in reports.</li><li>Compare examples in Learning story. Use Individual plan to track a measurable target.</li></ol>
     </details>
     <div className={c.highlight}><strong>Why this step?</strong><p>{goal.reason}</p>
      <p>{goal.judgement?"Recorded judgement · "+goal.judgement:"No judgement displayed for this step."} {samples.filter(s=>s.goal===choice).length} linked individual observations in the loaded portfolio.</p></div>
     <Progress samples={samples} goal={goal} goals={goals} today={localDay()} pace={pace} apply={adjust} day={day}/>
     <div className={c.grid}><div><label>How will you practise?<select value={pace} onChange={e=>adjust(Number(e.target.value))}>{approaches.map(([label],i)=><option key={label} value={i}>{label}</option>)}</select></label>
     <p>{activity}</p><strong>Watch for</strong><p>{prompt}</p></div>
     <fieldset><legend>Ways to participate</legend>{supports.map(([label,tip])=><label key={label} className={c.check}><input type="checkbox" checked={help.includes(label)} onChange={e=>choose(e.target.checked?[...help,label]:help.filter(v=>v!==label))}/><span>{label}{help.includes(label)&&<small>{tip}</small>}</span></label>)}</fieldset></div>
     <TeachingIdea key={JSON.stringify([choice,pace])} title={goal.title} stage={goal.stage} subject={goal.subject} approach={approach}/>
     <button className={c.primary} onClick={()=>switchTab(1)}>Record an observation</button>
     {goal.href&&<a href={goal.href}>View curriculum pathway</a>}
    </>}
    {tab===1&&<>
     <p>{prompt}</p>
     <fieldset disabled={busy}>
      <label>Observation date<input type="date" max={localDay()} value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>What did {name} do or say?<textarea rows={4} maxLength={1800} value={text} onChange={e=>write(e.target.value)} placeholder="Describe the strategy, the help given and what happened next."/></label>
      <label>Help given for this task (optional)
       <select value={level??""} onChange={e=>setLevel(asLevel(e.target.value))}>
        <option value="">Leave unrecorded</option>
        {Object.entries(assistance).map(([key,label])=><option key={key} value={key}>{label}</option>)}
       </select>
      </label>
      <small>Record teaching prompts only. Usual access tools such as a communication device can be used independently. This choice is saved with the observation and informs future suggestions.</small>
      <Voice append={value=>write(old=>[old.trimEnd(),value].filter(Boolean).join(" "))} active={listening} change={listen}/>
      <label className={c.check}><input type="checkbox" checked={report} onChange={e=>include(e.target.checked)}/>Include this observation in family reports</label>
      <small>{demo?"Use fictional details only. Changes clear on refresh.":"Saves to the selected learner’s family portfolio. No authority submission is made."}</small>
      <button type="button" className={c.primary} disabled={listening||!text.trim()||text.length>1800} onClick={record}>{busy?"Saving…":demo?"Add fictional observation":"Save to portfolio"}</button>
      <button type="button" disabled={listening} onClick={()=>switchTab(2)}>Review learning story</button>
     </fieldset>
     {problem&&<p role="alert">{problem}</p>}<p role="status">{message}</p>
    </>}
    {tab===2&&<>
     <p>Up to 250 loaded records · Individual portfolio observations linked to this exact step. Group records and records with unconfirmed participants are omitted. Only observations marked for reports can enter the story.</p>
     <div className={c.grid}><label>From<input type="date" value={from} onChange={e=>{start(e.target.value);select(null);includeSummary("");show(null)}}/></label><label>Through<input type="date" value={to} onChange={e=>{end(e.target.value);select(null);includeSummary("");show(null)}}/></label></div>
     {invalid?<p role="alert">Check the order and format of both dates.</p>:<>
      <p role="status">{chosen.length} of {rows.length} selected · {manual?"Your selection":"Automatic selection uses the earliest and up to three recent eligible examples."}</p>
      {!rows.length&&<p>Try another date range or record an observation for this goal.</p>}
      {rows.map(x=><label className={c.sample} key={x.id}><input type="checkbox" disabled={!x.report||(!selected.includes(x.id)&&chosen.length>=4)} checked={x.report&&selected.includes(x.id)} onChange={e=>{
        includeSummary("");select(e.target.checked?[...selected,x.id]:selected.filter(id=>id!==x.id));show(null)
       }}/><span><strong>{x.title}</strong><small>{day(x.date)} · {x.report?"Available for reports":"Portfolio only"}</small>{x.text}</span></label>)}
      {manual&&<button type="button" onClick={()=>{select(null);includeSummary("");show(null)}}>Restore automatic selection</button>}
      <StorySummary selected={chosen} day={day}/>
      {!!labels.length&&<label className={c.check}><input type="checkbox" checked={summary} onChange={e=>{includeSummary(e.target.checked?signature:"");show(null)}}/>Include help summary for selected observations</label>}
      <label>Family reflection (optional)<textarea rows={3} maxLength={1200} placeholder="What changed between examples? What help made a difference?" value={note} onChange={e=>{reflect(e.target.value);show(null)}}/></label>
      <small>The learning story draft stays in this tab. Review the copy before downloading. Photos and private journal reflections are excluded.</small>
      <button className={c.primary} disabled={!chosen.length} onClick={()=>show(story)}>Preview parent report</button>
      {preview===story&&chosen.length>0&&<article className={c.highlight}><h4>Parent report preview</h4><p className={c.copy}>{story}</p><button type="button" onClick={download}>Download text report</button></article>}
     </>}
    </>}
    {learnerId&&!demo&&<footer>
     <a href={"/my-day?learner_id="+encodeURIComponent(learnerId)}>My Day</a>
     <a href={"/my-portfolio?learner_id="+encodeURIComponent(learnerId)}>My Portfolio</a>
     <a href={"/my-reports?learner_id="+encodeURIComponent(learnerId)}>My Reports</a>
    </footer>}
   </div>
  </>}
 </section>
}
