"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {ReviewAction} from "../workspace";
import {actions,bands,explain,indicators,isOpen,nextCheck,options,stages,visible,workloads,type Board,type Item,type Step} from "../monitoring";
import s from "./review.module.css";
import a from "./overview.module.css";
import c from "./monitoring.module.css";

type Navigate=(to:string,id?:string)=>void;
type Save=(command:string,id?:string,data?:Record<string,unknown>)=>void;
const filters=[["all","All cases"],["3","Priority review"],["2","Check now"],["1","Upcoming"],["plans","Open plans"],
 ["referred","Referrals"],["repeat","Repeat patterns"],["family","Awaiting family"],["staff","Staff checks"],["mine","My cases"]];
function Reasons({row,board}:{row:Item;board:Board}){
 return <>{row.signals.map(x=><div className={c.signal} key={x.kind}>
  <span data-level={x.priority}>{x.owner==="family"?"Awaiting family":x.owner==="registrar"?"Registrar":"Officer"}</span>
  <span>{explain(x,board)}</span>
 </div>)}{!row.signals.length&&<small>No current indicators under these settings.</small>}</>;
}

function CaseSupport({board,save,navigate,busy}:{board:Board;save:Save;navigate:Navigate;busy:boolean}){
 const row=board.cases[0];
 const [step,choose]=useState<Step|"">("");
 const owner=board.team.find(m=>m.id===row.officer);
 const candidates=board.team.filter(m=>m.eligible&&m.id!==row.officer);
 const max=new Date(Date.parse(board.today)+365*86400000).toISOString().slice(0,10);
 return <div className={s.columns}><div className={s.stack}>
  <section className={s.card}>
   <small>{row.id.slice(0,8)} · {row.mine?"Assigned to you":owner?.name??"Check assignment"} · Registration {row.phase}</small>
   <h2>{row.name}</h2><strong>{bands[row.priority]} · {stages[row.stage]}</strong>
   <Reasons row={row} board={board}/>
   <p className={s.note}>{nextCheck(row)}</p>
   <div className={s.actions}>
    <button className={s.secondary} onClick={()=>navigate("registrations",row.id)}>Registration</button>
    {board.zone&&<button className={s.secondary} onClick={()=>navigate("pathways",row.id)}>Adjustments</button>}
    {row.mine&&<>
     <button className={s.secondary} onClick={()=>navigate("queue",row.id)}>Evidence review</button>
     <button className={s.secondary} onClick={()=>navigate("messages",row.id)}>Messages</button>
    </>}
   </div>
  </section>
  <section className={s.card}>
   <h2>Internal support plan</h2>
   <p>Staff only. These steps do not contact the family, change registration or clear existing deadlines. Use Registration for a formal intervention.</p>
   {row.stage==="refer"&&!board.registrar&&<p>Awaiting a registrar decision.</p>}
   <div className={s.actions}>{board.actions.map(op=><button key={op} aria-pressed={step===op} disabled={busy}
    onClick={()=>choose(op)} className={op===step?s.primary:s.secondary}>{actions[op]}</button>)}</div>
   {step&&<form className={c.form} key={step} onSubmit={e=>{
    e.preventDefault();const data=new FormData(e.currentTarget);
    save(step,row.id,{token:board.token,reason:String(data.get("reason")).trim(),date:data.get("date")});
   }}>
    <p>{step==="resolve"?"Explain why support can end. Any open obligations stay visible.":
     step==="refer"?"A registrar will review this referral in the monitoring queue.":
     step==="watch"?"Record what to check at the next review.":"Describe the support to offer, who will provide it and what to check next."}</p>
    <label>Reason and next step<textarea name="reason" required rows={4} minLength={8} maxLength={800}/></label>
    <small>Use fictional case details only. Leave out diagnoses and personal contact information. Saved notes form a permanent history.</small>
    {step!=="resolve"&&<label>Follow-up date (UTC)<input type="date" required name="date" min={board.today} max={max}/></label>}
    <div className={s.actions}><button disabled={busy} className={s.primary}>{actions[step]}</button>
     <button disabled={busy} type="button" className={s.link} onClick={()=>choose("")}>Cancel</button></div>
   </form>}
  </section>
 </div><aside className={s.stack}>
  {board.registrar&&<section className={s.card}><h2>Case allocation</h2>
   <p>Current officer · {owner?.name??"Check assignment"}</p>
   {!candidates.length?<small>No other eligible officer available.</small>:<form onSubmit={e=>{
    e.preventDefault();save("allocate",row.id,{token:board.token,officer:new FormData(e.currentTarget).get("officer")});
   }}>
    <label>New officer<select required name="officer" defaultValue=""><option value="">Select an officer</option>
     {candidates.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <label className={s.check}><input type="checkbox" required/>Transfer this case and its support history to the selected officer.</label>
    <button className={s.secondary} disabled={busy}>Transfer case</button>
   </form>}
  </section>}
  <section className={s.card}><h2>Support history</h2>
   {!board.history.length&&<p>No internal support steps recorded.</p>}
   {board.history.map(x=><article key={x.seq} className={c.entry}>
    <strong>{stages[x.stage]}</strong>
    <small>{x.role} · {new Date(x.at).toLocaleString("en-AU",{timeZone:"UTC"})} UTC</small>
    <p>{x.reason}</p>{x.date&&<small>Follow-up · {x.date} UTC</small>}
    <details><summary>Recorded context</summary>
     {x.actor&&<small>Recorded by · {x.actor}</small>}
     {!x.signals.length&&<small>No flags at the time.</small>}
     {x.signals.map(flag=><small key={flag.kind}>{indicators[flag.kind]} · {flag.count} {flag.due&&"· "+flag.due}</small>)}
    </details>
   </article>)}
  </section>
 </aside></div>;
}

export function Monitoring({action,navigate}:{action:ReviewAction;navigate:Navigate}){
 const [board,set]=useState<Board>();
 const [busy,lock]=useState(true),[editing,edit]=useState(false);
 const [filter,choose]=useState("all"),[owner,assign]=useState(""),[term,search]=useState("");
 const [note,say]=useState("");
 const epoch=useRef(0);
 const load=useCallback(async(command="list",id?:string,data:Record<string,unknown>={})=>{
  const key=++epoch.current;
  lock(true);say("");
  try{
   const read=(op:string)=>action("monitoring",{command:op,id,data});
   const write=command!=="list"&&command!=="read";
   let result=await read(command);
   if(key!==epoch.current)return;
   if(result.error)throw Error(result.error.code);
   if(write){
    edit(false);assign("");choose("all");search("");
    result=await action("monitoring",{command:"list"});
    if(key!==epoch.current)return;
    if(result.error)throw Error();
    say(command==="settings"?"Monitoring thresholds saved.":command==="allocate"?"Case transferred.":"Support history updated.");
   }
   if(!result.data)throw Error();
   set(result.data as Board);
  }catch(err){
   if(key!==epoch.current)return;
   set(undefined);edit(false);
   say(err instanceof Error&&err.message==="PT409"?"The case or settings changed. Refresh before making another decision.":
    "Unable to confirm access or save this step. Refresh and check the history before retrying.");
  }finally{if(key===epoch.current)lock(false)}
 },[action]);
 useEffect(()=>{
  function change(){
   epoch.current++;set(undefined);edit(false);say("");lock(true);
   if(!document.hidden)void load();
  }
  change();document.addEventListener("visibilitychange",change);
  return ()=>{epoch.current++;document.removeEventListener("visibilitychange",change)};
 },[load]);
 useEffect(()=>{
  if(!board||board.token||busy||editing)return;
  const timer=setTimeout(()=>void load(),60000);
  return ()=>clearTimeout(timer);
 },[board,busy,editing,load]);
 const cases=board?.cases??[],rows=visible(cases,filter,owner,term);
 const team=board?.registrar?workloads(board):[];
 return <>
  <div className={s.title}><div><h1>Monitoring & support</h1>
   <p>{board?.registrar?"Authority overview":"Assigned cases"} · Protected preview · Fictional cases only</p></div>
   <button className={s.secondary} disabled={busy} onClick={()=>{edit(false);void load()}}>{board?.token?"Back to monitoring":"Refresh"}</button>
  </div>
  {note&&<p className={s.note} role="status">{note}</p>}
  {busy&&<p role="status">Checking case access and dates…</p>}
  {board&&(board.token?<CaseSupport board={board} save={load} navigate={navigate} busy={busy}/>:<>
   <dl className={a.metrics}>{[["Visible cases",cases.length],["Priority review",cases.filter(x=>x.priority===3).length],
    ["Open support plans",cases.filter(isOpen).length],["Registrar referrals",cases.filter(x=>x.stage==="refer").length]].map(([label,value])=>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
   <section className={s.card}>
    <h2>How cases are prioritised</h2>
    <p>Review referrals and items {board.policy.grace}+ days past their date first. Check items due today, other overdue dates and repeat patterns next. Upcoming includes scheduled support checks and open interventions.</p>
    <p>Flag dates {board.policy.warning} days ahead and expiry {board.policy.lead} days ahead. Flag {board.policy.occurrences} or more late evidence cycles or formal interventions within {board.policy.window} days.</p>
    <small>Work queue only. Flags never determine compliance or trigger enforcement. List updates every minute · {board.today} UTC. Dates use UTC except arrangement reviews{board.zone?" ("+board.zone+")":""}. Unsaved edits clear when this tab is hidden.</small>
    {board.registrar&&<div className={s.actions}><button className={s.link} disabled={busy} onClick={()=>edit(!editing)}>{editing?"Cancel editing":"Adjust thresholds"}</button>
     <button className={s.link} onClick={()=>navigate("workflow")}>Renewal and overdue settings →</button></div>}
    {editing&&board.registrar&&<form className={c.form} onSubmit={e=>{
     e.preventDefault();const f=new FormData(e.currentTarget);
     const settings=Object.fromEntries(options.map(([k])=>[k,Number(f.get(k))]));
     void load("settings",undefined,{settings,version:board.version});
    }}>
     {options.map(([key,label,min,max])=><label key={key}>{label} ({min}–{max})<input type="number" name={key} required min={min} max={max} defaultValue={board.policy[key]}/></label>)}
     <button disabled={busy} className={s.primary}>Save for this authority</button>
    </form>}
   </section>
   {board.registrar&&<details className={c.team}><summary>Officer workload · {team.filter(x=>x.count>=board.policy.capacity).length} at or above {board.policy.capacity} cases</summary>
    <p>Counts cover visible cases. Select an officer to filter the list, then open a case to transfer it.</p>
    {team.map(m=><button key={m.id} className={c.member} onClick={()=>{assign(m.id);choose("all");search("")}}>
     <strong>{m.name}</strong><span>{m.count} cases · {m.priority} priority · {m.plans} plans {m.count>=board.policy.capacity?"· Review capacity":""}</span></button>)}
   </details>}
   <div className={c.tools}>
    <label>Find a learner or indicator<input type="search" value={term} onChange={e=>search(e.target.value)}/></label>
    {board.registrar&&<label>Assigned officer<select value={owner} onChange={e=>assign(e.target.value)}><option value="">All officers</option>
     {team.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
   </div>
   <nav aria-label="Monitor cases" className={a.tabs}>{filters.map(([k,v])=><button key={k} aria-pressed={filter===k} onClick={()=>choose(k)}>{v}</button>)}</nav>
   {!rows.length&&<p className={s.card}>{cases.length?"No cases match these filters.":"No eligible cases to display."}</p>}
   <div className={s.stack}>{rows.map(x=><article className={s.card} key={x.id}>
    <div className={c.top}><div><small>{x.mine?"Assigned to you":team.find(m=>m.id===x.officer)?.name??"Check assignment"} · {x.id.slice(0,8)}</small>
     <h3>{x.name} · {bands[x.priority]}</h3></div>
     <button className={s.secondary} disabled={busy} onClick={()=>{edit(false);void load("read",x.id)}}>Review case</button></div>
    <small>{stages[x.stage]}</small><Reasons row={x} board={board}/>
   </article>)}</div>
  </>)}
 </>;
}
