"use client";
import {useEffect,useState} from "react";
import type {ReviewAction} from "../workspace";
import s from "./review.module.css";

type Source={source_id:string;version:number;title:string;url:string|null;review_state:string;review_due:string;status:string};
type EventRow={seq:number;proposal:number;mine:boolean;profile:string;inScope:boolean;source_record:Source;rule_id:string;
 action:string;starts:string;existing_from:string;citation:string;wording:string;reason:string;recorded_at:string;impact:number};
type Register={mapped:boolean;profile:string;zone:string;day:string;until:string;expected:number;register:number;cohort:string;
 sources:Source[];rules:{id:string;label:string;basis:string;when?:unknown}[];events:EventRow[];
 current:Record<string,{wording:string;version:number}>;learners:{id:string;name:string;joined:string}[];
 history:{stream:string;event_no:number;captured:string;edition:{profile:string;revision:number;mapping:number;guidance:Record<string,{wording:string;citation:string;version:number}>}}[]};

function Impact({data,start,existing}:{data:Register;start:string;existing:string}){
 const delayed=data.learners.filter(l=>l.joined<start&&existing>start);
 return <details>
  <summary>{data.learners.length} potentially affected · {delayed.length} with a later start</summary>
  <p>All active linked general files in this authority. Individual conditions and exemptions still need review.</p>
  <ul>{data.learners.map(l=><li key={l.id}>{l.name} · {delayed.includes(l)?existing:start}</li>)}</ul>
 </details>;
}
function Reason(){
 return <label>Internal reason<textarea name="reason" required minLength={8} maxLength={800} placeholder="Explain the decision without personal information"/></label>;
}
export function Changes({action,open}:{action:ReviewAction;open:()=>void}){
 const [file,selectFile]=useState("");
 const [data,set]=useState<Register>(),[busy,wait]=useState(true),[message,say]=useState("");
 const [rule,choose]=useState(""),[start,date]=useState(""),[existing,delay]=useState("");
 useEffect(()=>{
  let live=true;
  action("changes",{}).then(r=>{if(live&&!r.error)set(r.data as Register)})
   .catch(()=>{}).finally(()=>{if(live)wait(false)});
  return ()=>{live=false};
 },[action]);
 async function run(command:string,fields:Record<string,unknown>={}){
  wait(true);say("");
  try{
   const response=await action("changes",{command,data:{...fields,expected:data?.expected,register:data?.register,cohort:data?.cohort}});
   if(response.error){
    say(response.error.code==="PT409"?"Check Regulatory watch for pending edits, then refresh sources, files and revisions.":
     "Unable to save. Check access, dates, source checks and pending changes for this rule.");
    return;
   }
   set(response.data as Register);selectFile(String(fields.learner??""));
   if(command!=="list"){say("Change recorded.");date("");delay("");choose("")}
  }catch{say("Connection interrupted. Refresh to confirm the latest record.")}
  finally{wait(false)}
 }
 const head=<section className={s.card}>
  <div className={s.title}><h2>Legislative changes</h2><button className={s.secondary} disabled={busy} onClick={()=>run("list")}>Refresh</button></div>
  <p>Monitor registered sources and revise family guidance. Rule logic, deadlines and enforcement remain unchanged.</p>
  <button className={s.secondary} onClick={open}>Manage sources in Assurance</button>
  <p role="status">{busy?"Loading register…":message||(!data?"Register unavailable.":!data.mapped?"No current framework mapped to this authority.":"")}</p>
 </section>;
 if(!data?.mapped)return head;
 const d=data,refs=d.sources.filter(x=>x.status==="reference"),selected=d.rules.find(x=>x.id===rule);
 const latest=d.events.filter((x,i)=>x.inScope&&d.events.findIndex(y=>y.proposal===x.proposal)===i);
 const current=(id:string)=>d.current[id]?.wording??d.rules.find(r=>r.id===id)?.basis;
 return <div className={s.stack}>
  {head}
  <section className={s.card}>
   <small>{d.profile} · {d.day} · {d.zone}</small>
   <h2>{d.sources.filter(x=>x.review_state!=="checked").length} sources needing attention</h2>
   <p>Review dates, recorded flags and registered versions are checked on refresh. Verify amendments with the issuing body.</p>
   {d.sources.map(x=><p key={x.source_id}><strong>{x.review_state} · </strong>
    {x.url?<a href={x.url} target="_blank" rel="noreferrer">{x.title}</a>:x.title} · v{x.version} · review by {x.review_due}</p>)}
  </section>
  {latest.filter(x=>x.action==="propose"||x.action==="approve"&&(x.existing_from>d.day||d.current[x.rule_id]?.version===x.proposal)).map(x=>{
   const pending=x.action==="propose",future=x.starts>d.day;
   const checked=refs.some(y=>y.source_id===x.source_record.source_id&&y.version===x.source_record.version&&y.review_state==="checked");
   return <section className={s.card} key={x.seq}>
    <small>v{x.proposal} · {pending?"Awaiting review":future?"Scheduled":x.existing_from>d.day?"In transition":"Active"}</small>
    <h2>{d.rules.find(r=>r.id===x.rule_id)?.label??x.rule_id}</h2>
    <p>{x.source_record.title} · {x.citation}</p>
    {(pending||future)&&<p>Current · {current(x.rule_id)}</p>}
    <p><strong>{pending?"Proposed":"Approved"} guidance</strong> · {x.wording}</p>
    <p>Starts {x.starts} · Existing files from {x.existing_from}</p>
    <p>Reason · {x.reason}</p>
    <Impact data={d} start={x.starts} existing={x.existing_from}/>
    {pending&&x.mine&&<p>Another registrar must review your proposal.</p>}
    {pending&&!checked&&<p>Approval requires a current checked source.</p>}
    {pending&&x.starts<d.day&&<p>Start date passed. Withdraw and submit a new date.</p>}
    {(pending||future)&&<form onSubmit={e=>{
     e.preventDefault();
     const command=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null)?.value;
     if(command)void run(command,{proposal:x.proposal,reason:new FormData(e.currentTarget).get("reason")});
    }}>
     <Reason/>
     <div className={s.actions}>
      {pending&&!x.mine?<><button value="approve" disabled={busy||!checked||x.starts<d.day} className={s.primary}>Approve guidance</button>
       <button value="reject" disabled={busy} className={s.secondary}>Reject</button></>:
       <button value="withdraw" disabled={busy} className={s.secondary}>Withdraw</button>}
     </div>
    </form>}
   </section>;
  })}
  <section className={s.card}>
   <h2>Propose an amendment</h2>
   {!refs.length||!d.rules.length?<p>No eligible family guidance rules and sources for this framework.</p>:
   <form key={d.expected+"-"+d.register} onSubmit={e=>{
    e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));
    void run("propose",{...fields,version:refs.find(x=>x.source_id===fields.source)?.version});
   }}>
    <label>Registered source<select name="source" required>{refs.map(x=><option key={x.source_id} value={x.source_id}>{x.title} · v{x.version}</option>)}</select></label>
    <label>Rule<select name="rule" required value={rule} onChange={e=>choose(e.target.value)}>
     <option value="">Select a rule</option>{d.rules.map(x=><option value={x.id} key={x.id}>{x.label}</option>)}</select></label>
    {selected&&<p>Current · {current(rule)}</p>}
    <label>Amending instrument and clause<input required name="citation" minLength={5} maxLength={200}/></label>
    <label>Revised guidance for families<textarea name="wording" required minLength={10} maxLength={600}/></label>
    <small>Families can see the citation and guidance. Exclude personal information.</small>
    <label>Effective date<input type="date" required name="starts" min={d.day} max={d.until} value={start} onChange={e=>date(e.target.value)}/></label>
    <label>Optional later start for files linked before that date<input type="date" name="existing" min={start||d.day} max={d.until} value={existing} onChange={e=>delay(e.target.value)}/></label>
    <Impact data={d} start={start||d.day} existing={existing||start||d.day}/>
    <Reason/><button className={s.primary} disabled={busy}>Submit for independent review</button>
   </form>}
  </section>
  <section className={s.card}>
   <h2>Change history</h2>
   {!d.events.length&&<p>No amendments recorded.</p>}
   {d.events.map(x=><details key={x.seq}><summary>{x.recorded_at.slice(0,10)} · {x.profile} · {x.rule_id} v{x.proposal} · {x.action}</summary>
    <p>{x.citation} · {x.wording}</p><p>{x.reason} · {x.impact} potential files at recording</p></details>)}
  </section>
  <section className={s.card}>
   <h2>Guidance at the time of review</h2>
   <p>Up to 50 recent registration and review records captured since tracking began.</p>
   <label>Active file<select disabled={busy} value={file} onChange={e=>run("list",{learner:e.target.value})}>
    <option value="">Look up a file</option>{d.learners.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
   {file&&!d.history.length&&<p>No editions recorded for this file.</p>}
   {d.history.map(x=><details key={x.stream+x.event_no}><summary>{x.captured.slice(0,10)} · {x.stream} #{x.event_no}</summary>
    <p>{x.edition.profile} · Framework v{x.edition.revision} · Mapping {x.edition.mapping}</p>
    {!Object.keys(x.edition.guidance).length&&<p>Base guidance only</p>}
    {Object.entries(x.edition.guidance).map(([key,g])=><p key={key}>{key} v{g.version} · {g.wording} · {g.citation}</p>)}
    <details><summary>Full record</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(x.edition,null,2)}</pre></details></details>)}
  </section>
 </div>;
}
