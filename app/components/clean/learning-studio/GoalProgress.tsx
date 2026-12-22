import {assistance,progress} from "./progress";
import type {Sample,Goal} from "./model";
import c from "./studio.module.css";

export function Progress({samples,goal,goals,today,apply,pace,day}:{
  samples:Sample[];goal:Goal;goals:Goal[];today:string;apply:(i:number)=>void;pace:number;day:(s:string)=>string
}) {
  const result=progress(samples,goal.id,today);
  const byGoal=new Map<string,Sample[]>();
  for(const sample of samples){
    if(!sample.level||sample.goal===goal.id) continue;
    const group=byGoal.get(sample.goal)??[];
    group.push(sample);
    byGoal.set(sample.goal,group);
  }
  const other=goals.filter(g=>{
    const group=byGoal.get(g.id);
    return group&&progress(group,g.id,today).review;
  });
  return <section className={c.progress} aria-label="Goal progress">
    <small>GOAL PROGRESS · {result.history.length} {result.history.length===1?"day":"days"} with observations of support</small>
    <h4>{result.title}</h4>
    <p>{result.reason}</p>
    {!!result.history.length&&<ol>{result.history.slice(-3).map(({date,level})=>
      <li key={date}><small>{day(date)}</small>{level==="mixed"?"Mixed support":assistance[level]}</li>
    )}</ol>}
    <strong>Suggested approach · {["Model together","Practise independently","Apply somewhere new"][result.pace]}</strong>
    {pace!==result.pace&&<div><button type="button" onClick={()=>apply(result.pace)}>Use suggested approach</button></div>}
    <details><summary>How this suggestion works</summary>
      <p>We compare the last two days with recorded help in the past 28 days for this goal. More than one observation on a day counts once. Different levels on the same day count as mixed. Unlabelled work is skipped.</p>
      <p>Only loaded individual portfolio records are considered. A prompt can be a planned adjustment. Keep any access supports the learner needs. You choose the approach and any assessment.</p>
    </details>
    {!!other.length&&<details><summary>Other goals to review ({other.length})</summary><p>Choose a goal above to inspect its observations.</p>
      <ul>{other.map(g=><li key={g.id}>{g.subject} · {g.title}</li>)}</ul></details>}
  </section>
}
