"use client";
import {PilotSummary} from "./PilotSummary";
import {useEffect,useState} from "react";
import type {ReviewAction} from "../workspace";
import {reportConsistent,executiveCSV,type Report,type Counts,type Summary} from "../reporting";
import s from "./review.module.css";
import a from "./overview.module.css";
import b from "./reporting.module.css";

function download(name:string,data:Report){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob([executiveCSV(name,data)],{type:"text/csv;charset=utf-8"}));
 link.download="governance-"+data.today+".csv";
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

function Breakdown({title,first,rows,staff=false}:{title:string;first:string;rows:(Counts & {label:string;ready?:number})[];staff?:boolean}){
 const peak=Math.max(1,...rows.map(r=>r.files));
 return <section className={s.card+" "+(staff?b.private:"")}>
  <h2>{title}</h2>
  {!rows.length?<p>No open files in this group.</p>:<div className={b.scroll} tabIndex={0} role="region" aria-label={title}>
   <table aria-label={title}>
    <thead><tr><th>{first}</th><th>Files</th><th>{staff?"Ready":"Current"}</th><th>Evidence overdue</th><th>Actions overdue</th></tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i}><th scope="row">{row.label}
     <span aria-hidden="true" style={{width:100*row.files/peak+"%"}}/></th>
     <td>{row.files}</td><td>{staff?row.ready:row.current_count}</td><td>{row.late}</td><td>{row.overdue}</td>
    </tr>)}</tbody>
   </table></div>}
 </section>
}
export function Reporting({name,action}:{name:string;action:ReviewAction}){
 const [data,setData]=useState<Report|null>(null);
 const [failed,fail]=useState(false);
 const [version,retry]=useState(0);
 useEffect(()=>{
  let epoch=0;
  async function refresh(){
   const token=++epoch;
   if(document.hidden){setData(null);return}
   try{
    const result=await action("reporting",{});
    if(token!==epoch)return;
    const report=result.data as Report;
    if(result.error||!reportConsistent(report))throw Error();
    setData(report);fail(false);
   }catch{if(token===epoch){setData(null);fail(true)}}
  }
  void refresh();
  const timer=setInterval(refresh,60000);
  document.addEventListener("visibilitychange",refresh);
  return ()=>{epoch++;clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[action,version]);
 function reload(){fail(false);setData(null);retry(n=>n+1)}
 if(!data)return failed?<p role="alert">Report unavailable or totals inconsistent. Check the source records and refresh before exporting. <button className={s.link} onClick={reload}>Retry</button></p>:<p role="status">Preparing report…</p>;
 const c=data.rows.find(r=>r.kind==="all")!;
 const group=(kind:Summary["kind"])=>data.rows.filter(r=>r.kind===kind);
 const due=c.first30+c.next30+c.final30;
 return <article className={b.report}>
  <div className={s.title}><div><h1>Compliance reports</h1><p>{name} · {data.today} UTC · Fictional records</p></div>
   <div className={s.actions}><button className={s.link} onClick={reload}>Refresh</button>
    <button className={s.link} onClick={()=>download(name,data)}>Export CSV</button>
    <button className={s.primary} onClick={()=>window.print()}>Print / Save PDF</button></div>
  </div>
  <p role="status">General register · {c.files} open files. The export excludes staff names and Tasmania pilot totals. Refresh before relying on a saved copy.</p>
  <dl className={a.metrics}>
   <div><dt>Open files</dt><dd>{c.files}</dd></div>
   <div><dt>Current registrations</dt><dd>{c.current_count}</dd></div>
   <div><dt>Evidence overdue</dt><dd>{c.late}</dd></div>
   <div><dt>Actions overdue</dt><dd>{c.overdue}</dd></div>
  </dl>
  {c.suspended!==undefined&&<section className={s.card}>
   <h2>Registration exceptions</h2>
   <p>{c.suspended} suspended · {c.registration_closed} closed · {c.checks_open} condition checks outstanding ({c.checks_late} overdue)</p>
   <p>Suspended and closed registrations are excluded from current approvals. Their learner files remain open for evidence and review.</p>
  </section>}
  <PilotSummary pilot={data.pilot}/>
  <div className={b.grid}>
   <section className={s.card}><h2>Renewal forecast</h2>
    <p>{due} expiring within 90 days · {c.filed} renewals filed · {due-c.filed} yet to file</p>
    {([["Today to 30 days",c.first30],["31–60 days",c.next30],["61–90 days",c.final30]] as const).map(([label,n])=>
     <div className={a.stage} key={label}><div><span>{label}</span><strong>{n}</strong></div>
      <div><i style={{width:100*n/(due||1)+"%"}}/></div></div>)}
    <small>Based on recorded expiry dates. Pending renewals retain their previous expiry.</small>
   </section>
   <section className={s.card}><h2>Work awaiting attention</h2>
    <dl className={b.list}>{Object.entries({"Initial applications":c.initial,"Pending renewals":c.renewals,
     "Expired registrations":c.expired,"Evidence due within 7 days":c.soon,"Evidence ready for review":c.ready,
     "Interventions awaiting family, including overdue":c.waiting,"Responses awaiting staff":c.responses}).map(([label,n])=>
      <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
   </section>
  </div>
  <p>Current registrations include {c.conditional} conditional approvals. Overdue counts start the day after the deadline. Follow-up questions have no assumed deadline. Categories can overlap.</p>
  <Breakdown title="Six-month trend" first="As at UTC" rows={data.trend.map(t=>({...t,label:t.cutoff}))}/>
  <p>Month-end positions and today for files still open and visible. Held, closed and conflicted files are excluded throughout. These counts do not establish statutory compliance.</p>
  <Breakdown title="Regional distribution" first="Officer team region" rows={group("region")}/>
  <Breakdown title="Enrolment cohorts" first="Year opened" rows={group("cohort").sort((x,y)=>y.label.localeCompare(x.label))}/>
  <Breakdown title="Officer workload" first="Assigned staff" staff rows={group("officer")}/>
  <p className={b.private}>Only staff with files appear. Executive exports omit the officer breakdown. Figures refresh every minute.</p>
 </article>
}
