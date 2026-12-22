import {useEffect,useState,useRef,type FormEvent} from "react";
import {offset,reminder,type Cycle,type CycleStore} from "./cycles";
import {CycleReport} from "./CycleReport";
import type {Goal} from "./model";
import c from "./studio.module.css";

type Props={initialPlan?:string;name:string;goal?:Goal;today:string;store:CycleStore;demo?:boolean;
  active:boolean;visit:()=>void;disabled:boolean;strategy:string};
export function LearningPlans({initialPlan,name,goal,today,store,demo,active,visit,disabled,strategy}:Props){
  const [rows,setRows]=useState<Cycle[]>([]);
  const [selected,pick]=useState(initialPlan??"");
  const [state,status]=useState<"loading"|"ready"|"failed">("loading");
  const [refresh,reload]=useState(0);
  const [busy,saving]=useState(false);
  const [error,warn]=useState("");
  const [message,say]=useState("");
  const guard=useRef(false);
  const [visited,setVisited]=useState(active);
  useEffect(()=>{if(active)setVisited(true)},[active]);
  useEffect(()=>{
    let live=true;
    status("loading");
    store.list().then(data=>{
      if(live){setRows(data);status("ready")}
    }).catch(()=>{if(live)status("failed")});
    return ()=>{live=false};
  },[store,refresh]);
  const current=rows.find(x=>x.goal===goal?.id&&!x.outcome);
  const cycle=rows.find(x=>x.id===selected)??current??(!goal?rows[0]:undefined);
  const due=rows.filter(x=>!x.outcome&&x.due<=offset(today,7)).sort((a,b)=>a.due.localeCompare(b.due));
  function change(id:string){pick(id);warn("");say("")}
  function retry(){change("");reload(n=>n+1)}
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(guard.current||state!=="ready")return;
    const form=event.currentTarget;
    const data=new FormData(form);
    const get=(key:string)=>String(data.get(key)??"").trim();
    say("");warn("");
    guard.current=true;saving(true);
    try{
      let saved:Cycle;
      if(!cycle&&goal){
        const baseline=Number(get("baseline")),target=Number(get("target")),total=Number(get("total"));
        const started=get("started"),end=get("due");
        if(!get("measure")||!get("strategy"))return warn("Describe the measure and teaching plan.");
        if(target<=baseline||target>total)return warn("Choose a target above baseline and within the number of attempts.");
        if(end<=started||end>offset(started,365))return warn("Choose a review date after baseline and within one year.");
        saved=await store.create({goal:goal.id,title:goal.title,started,due:end,total,baseline,target,measure:get("measure"),strategy:get("frequencyCount")+(get("frequencyCount")==="1"?" session":" sessions")+" per week · "+get("strategy")});
      }else if(cycle&&!cycle.outcome){
        if(get("outcome")){
          if(!get("reflection"))return warn("Record what you learned and the next step.");
          saved=await store.update(cycle,{outcome:get("outcome"),reflection:get("reflection")});
        }else{
          const check={date:get("date"),score:Number(get("score")),note:get("note")};
          saved=await store.update(cycle,{checks:[...cycle.checks,check]});
        }
      }else return;
      setRows(old=>[saved,...old.filter(x=>x.id!==saved.id)]);
      pick(saved.id);say(demo?"Saved in this fictional session.":"Saved to your private learning plans.");
    }catch{warn("Save could not be confirmed. Another session may have changed this plan. Copy any draft notes before reloading.")}
    finally{guard.current=false;saving(false)}
  }
  if(state!=="ready")return active?<div role="status">{state==="loading"?"Loading plans…":<>Plans unavailable. <button onClick={retry}>Try again</button></>}</div>:null;
  if(selected&&!rows.some(x=>x.id===selected))return <p role="alert">That plan is no longer available. <button type="button" onClick={retry}>Reload plans</button></p>;
  const earliest=cycle?offset(cycle.checks[cycle.checks.length-1]?.date??cycle.started,1):today;
  return <>
    {!active&&due.length>0&&<button disabled={disabled} onClick={()=>{change(due[0].id);visit()}}>
      {reminder(due[0],today)} · {due[0].title} {due.length>1?"("+due.length+" due within a week or overdue)":""}
    </button>}
    {(active||visited)&&<section hidden={!active} className={c.cycles} aria-label="Individual learning plans">
      <p>{demo?"Fictional plans clear on refresh.":"Only you can see these plans while you belong to this family."} Reviews appear here from seven days before the due date. Nothing is sent automatically.</p>
      <small>Save before switching goals, plans or learners. Unsaved edits clear when you switch.</small>
      <fieldset disabled={busy}>
        {rows.length>0&&<label>Plans for {name}
          <select value={cycle?.id??""} onChange={e=>change(e.target.value)}>
            {goal&&!current&&<option value="">New plan for {goal.title}</option>}
            {rows.map(x=><option value={x.id} key={x.id}>{reminder(x,today)} · {x.title} · {x.started}</option>)}
          </select>
        </label>}
        {cycle?<div key={cycle.id+cycle.revision}>
          <CycleReport cycle={cycle} name={name} today={today}/>
          {!cycle.outcome&&<>
            <h4>Follow-up check</h4>
            {earliest>today?<p>Record the next comparable check from {earliest}.</p>:
             <form onSubmit={submit}>
              <p>Use the same measure and number of attempts. Check the result before saving. Saved scores stay in the history.</p>
              <div className={c.grid}>
                <label>Check date<input name="date" type="date" min={earliest} max={today} defaultValue={today} required/></label>
                <label>Correct out of {cycle.total}<input name="score" type="number" min="0" max={cycle.total} required/></label>
              </div>
              <label>Strategy or help observed (optional)<input name="note" maxLength={300}/></label>
              <button className={c.primary}>Save follow-up</button>
             </form>}
            <details><summary>Review and close cycle</summary>
              <form onSubmit={submit}>
                <label>Decision<select name="outcome" required defaultValue=""><option value="" disabled>Choose a decision</option>
                  <option disabled={!cycle.checks.length}>Complete</option><option>Adapt</option><option>Pause</option>
                </select></label>
                <label>What changed and what comes next?<textarea name="reflection" required maxLength={600}/></label>
                <small>Closing preserves this history. Start another cycle to continue with an adjusted target.</small>
                <button>Save review and close</button>
              </form>
            </details>
          </>}
          {cycle.outcome&&goal&&!current&&<button onClick={()=>change("")}>Start another cycle for {goal.title}</button>}
        </div>:goal&&<form key={goal.id} onSubmit={submit}>
          <h4>New plan · {goal.title}</h4>
          <label>What counts as a correct response?<textarea name="measure" required maxLength={300} placeholder="For example, identifies one quarter without a prompt."/></label>
          <label>Sessions per week<input name="frequencyCount" type="number" min="1" max="7" defaultValue="3" required/></label>
          <label>Teaching strategy<textarea name="strategy" required maxLength={560} defaultValue={strategy} rows={4}/></label>
          <div className={c.grid}>
            <label>Baseline date<input type="date" name="started" min="1900-01-01" max={today} defaultValue={today} required/></label>
            <label>Review date<input type="date" name="due" defaultValue={offset(today,14)} required/></label>
            <label>Attempts per check<input name="total" type="number" min="1" max="1000" defaultValue="10" required/></label>
            <label>Baseline correct<input name="baseline" type="number" min="0" max="999" required/></label>
            <label>Target correct<input name="target" type="number" min="1" max="1000" required/></label>
          </div>
          <button className={c.primary}>Start intervention cycle</button>
        </form>}
      </fieldset>
      {error&&<p role="alert">{error} <button onClick={retry}>Reload plans</button></p>}
      <p role="status">{busy?"Saving…":message}</p>
    </section>}
  </>;
}
