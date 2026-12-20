"use client";
import {useEffect,useRef,useState} from "react";
import type {ReviewAction,Authority} from "../workspace";
import {change,display,percent,position,positionHeaders,printable,privacy,regulatoryCSV,scope,sheets,slots,
 type ExecutiveReport,type Peer,type Sheet,type Value} from "../executive";
import s from "./review.module.css";
import a from "./overview.module.css";
import c from "./executive.module.css";

const tabs=["Overview","Capacity","Interventions","Evidence","Compare","Regulatory draft"];
function Table({sheet}:{sheet:Sheet}){
 return <section className={s.card}>
  <h2>{sheet.heading}</h2><p>{sheet.description}</p>
  {!sheet.rows.length?<p>No records in this group.</p>:<div className={c.scroll} role="region" aria-label={sheet.heading} tabIndex={0}>
   <table><thead><tr>{sheet.columns.map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead>
   <tbody>{sheet.rows.map((row,i)=><tr key={i}><th scope="row">{row[0]}</th>
    {row.slice(1).map((x,j)=><td key={j} className={x===null?c.muted:undefined}>{typeof x==="string"?x:display(x)}</td>)}</tr>)}</tbody></table>
  </div>}
 </section>;
}
function Bars({points,title}:{points:{label:string;value:Value}[];title:string}){
 const peak=Math.max(1,...points.map(x=>x.value??0));
 return <figure className={c.chart}><figcaption>{title}</figcaption>{points.map(x=><div key={x.label}>
  <span>{x.label}</span><div aria-hidden="true" className={x.value===null?c.masked:c.track}><i style={{width:(x.value??0)*100/peak+"%"}}/></div>
  <strong>{display(x.value)}</strong>
 </div>)}</figure>;
}
function Scenario({data}:{data:ExecutiveReport}){
 const [input,changeInput]=useState("");
 const rate=Number(input);
 const valid=Number.isInteger(rate)&&rate>=1&&rate<=1000;
 return <section className={s.card}>
  <h2>Review capacity scenario</h2>
  <p>Estimate how many officers would be needed for the scheduled files in each band. Choose a throughput based on your local workload.</p>
  <label>Files one officer can review per band<input type="number" min={1} max={1000} value={input} onChange={e=>changeInput(e.target.value)}/></label>
  {input&&!valid&&<p role="alert">Enter a whole number from 1 to 1,000.</p>}
  {valid&&<div aria-live="polite">{data.forecast.map(x=><p key={x.from}>{x.from} – {x.to} · <strong>{x.work===null?"Withheld":display(slots(x.work,rate))+" officers"}</strong></p>)}</div>}
  <small>Rounds up to whole officers. Assumes equal effort per file and no unplanned work. This scenario stays in the browser and is excluded from exports.</small>
 </section>;
}
function Compare({report,action,peers}:{report:ExecutiveReport;action:ReviewAction;peers:Authority[]}){
 const [id,select]=useState("");
 const [other,show]=useState<Peer>();
 const [error,fail]=useState(false);
 useEffect(()=>{
  let active=true;
  if(id)void action("executive",{compare:id}).then(r=>{
   if(!active)return;
   const value=r.data as Peer;
   if(r.error||!value||value.today!==report.today)fail(true);else show(value);
  }).catch(()=>{if(active)fail(true)});
  return ()=>{active=false};
 },[id,report.today,action]);
 return <>
  <section className={s.card}>
   <h2>Authority and jurisdiction comparison</h2>
   <p>Compare the current authority with another office you administer. A mapped profile describes the office’s current configuration. It does not identify the governing law for every historical case.</p>
   {peers.length?<label>Comparison office<select value={id} onChange={e=>{show(undefined);fail(false);select(e.target.value)}}>
    <option value="">Choose another office</option>{peers.map(x=><option key={x.id} value={x.id}>{x.name} · {x.id.slice(0,8)}</option>)}
   </select></label>:<small>No additional registrar workspace available.</small>}
   {id&&!other&&<p role="status">{error?"Cannot verify both reports for the same day. Refresh and check access.":"Checking access…"}</p>}
  </section>
  {other&&<Table sheet={{heading:"Current positions",description:"Office counts are shown separately. Compare coverage and local rules before interpreting differences. This comparison is excluded from exports.",
   columns:["Office · Profile",...positionHeaders,"Current share"],rows:[report,other].map(x=>[x.authority+" · "+(x.jurisdiction??"Unmapped"),...position(x.summary),percent(x.summary.current_count,x.summary.files)])}}/>}
 </>;
}

export function Executive({action,peers,navigate}:{action:ReviewAction;peers:Authority[];navigate:(key:string)=>void}){
 const [data,set]=useState<ExecutiveReport>();
 const [tab,choose]=useState("Overview");
 const [metric,pick]=useState<"current_count"|"late"|"overdue"|"files">("current_count");
 const [failed,fail]=useState(false),[busy,lock]=useState(false);
 const [version,refresh]=useState(0),[notice,say]=useState("");
 const epoch=useRef(0);
 useEffect(()=>{
  async function load(){
   const key=++epoch.current;
   set(undefined);fail(false);lock(false);say("");
   if(document.hidden)return;
   try{
    const r=await action("executive",{});
    if(key!==epoch.current)return;
    const x=r.data as ExecutiveReport;
    if(r.error||x?.status!=="preview"||x.edition!==1||x.trend.length!==6||x.forecast.length!==3)throw Error();
    set(x);
   }catch{if(key===epoch.current)fail(true)}
  }
  void load();
  const timer=setInterval(load,300000);
  document.addEventListener("visibilitychange",load);
  return ()=>{epoch.current++;clearInterval(timer);document.removeEventListener("visibilitychange",load)};
 },[action,version]);
 async function download(format:"print"|"csv"){
  if(busy)return;
  const key=++epoch.current;
  lock(true);say("");
  try{
   const response=await action("executive",{format});
   if(key!==epoch.current)return;
   const report=response.data as ExecutiveReport;
   if(response.error||!report?.reference||report.edition!==1||report.status!=="preview")throw Error();
   set(report);
   const csv=format==="csv";
   const url=URL.createObjectURL(new Blob([csv?regulatoryCSV(report):printable(report)],{type:csv?"text/csv;charset=utf-8":"text/html;charset=utf-8"}));
   const a=document.createElement("a");a.href=url;a.download="governance-draft-"+report.today+"-"+report.reference.slice(0,8)+(csv?".csv":".html");a.click();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
   say("Draft generated · "+report.reference+(csv?"":" · Open the HTML file to print or save as PDF."));
  }catch{if(key===epoch.current){set(undefined);fail(true)}}
  finally{if(key===epoch.current)lock(false)}
 }
 if(!data)return failed?<p role="alert">The executive report could not be verified. <button className={s.link} onClick={()=>refresh(v=>v+1)}>Retry</button></p>:<p role="status">Checking executive reporting access…</p>;
 const all=sheets(data),m=data.summary;
 const tiles:[string,Value][]=[["Open files",m.files],["Current registrations",m.current_count],["Overdue evidence",m.late],["Open support plans",data.support.active]];
 const trend=data.trend,latest=trend[trend.length-1],prior=trend[trend.length-2];
 return <>
  <header className={s.title}><div><h1>Executive intelligence</h1>
   <p>{data.authority} · {data.jurisdiction??"Unmapped"} · {new Date(data.generated).toLocaleString("en-AU",{timeZone:"UTC"})} UTC</p></div>
   <button className={s.secondary} disabled={busy} onClick={()=>refresh(v=>v+1)}>Refresh</button>
  </header>
  <p className={s.note}>{scope} {privacy}</p>
  <dl className={a.metrics}>{tiles.map(([label,n])=><div key={label}><dt>{label}</dt><dd className={n===null?c.hiddenValue:undefined}>{display(n)}</dd></div>)}</dl>
  <nav className={a.tabs} aria-label="Executive reports">{tabs.map(x=><button key={x} aria-pressed={x===tab} onClick={()=>choose(x)}>{x}</button>)}</nav>
  <div className={s.stack}>
   {tab==="Overview"&&<>
    <section className={s.card}><h2>Movement since last month-end</h2>
     <label>Trend measure<select value={metric} onChange={e=>pick(e.target.value as typeof metric)}>
      <option value="current_count">Current registrations</option><option value="files">Open files</option>
      <option value="late">Overdue evidence</option><option value="overdue">Overdue interventions</option>
     </select></label>
     <Bars title={change(prior[metric],latest[metric])+" since "+prior.cutoff} points={trend.map(x=>({label:x.cutoff,value:x[metric]}))}/>
     <div className={s.actions}><button className={s.link} onClick={()=>navigate("monitoring")}>Review monitoring queue →</button>
      <button className={s.link} onClick={()=>choose("Regulatory draft")}>Prepare report →</button></div>
    </section>
    <Table sheet={all[1]}/><Table sheet={all[0]}/>
   </>}
   {tab==="Capacity"&&<>
    <Table sheet={all[2]}/><Scenario data={data}/><Table sheet={all[3]}/>
    <button className={s.link} onClick={()=>navigate("monitoring")}>Open workload and allocation tools →</button>
   </>}
   {tab==="Interventions"&&<><Table sheet={all[4]}/><Table sheet={all[5]}/>
    <p className={s.note}>Use the support record to investigate delays. An open plan may reflect ongoing support or incomplete recording.</p></>}
   {tab==="Evidence"&&<><section className={s.card}><h2>Review activity</h2>
    <Bars title="Files with a recorded finding" points={data.quality.map(q=>({label:q.cutoff,value:q.completed}))}/>
    <p>Review a sample of cases before interpreting a change in clarification or sufficiency rates. The latest month is partial.</p>
   </section><Table sheet={all[6]}/></>}
   {tab==="Compare"&&<><Compare report={data} action={action} peers={peers}/><Table sheet={all[7]}/></>}
   {tab==="Regulatory draft"&&<>
    <section className={s.card}><h2>Authority briefing · Draft</h2>
     <p>Generates a new dated copy for this authority and records its reference and protected totals. Includes the tables below. Excludes staff names, case details, comparisons with other offices and planning scenarios.</p>
     <p>Check local reporting definitions and sign-off requirements before external use. Nothing is sent or filed.</p>
     <div className={s.actions}><button className={s.primary} disabled={busy} onClick={()=>void download("print")}>Download printable briefing</button>
      <button className={s.secondary} disabled={busy} onClick={()=>void download("csv")}>Export CSV</button></div>
     <p role="status">{busy?"Preparing a fresh report…":notice}</p>
    </section>
    {all.map(sheet=><Table key={sheet.heading} sheet={sheet}/>)}
   </>}
  </div>
 </>;
}
