"use client";
import {useState} from "react";
import {samples,state,apply,tas,findings,caseFile,reportRows,headings,type Entry} from "./model";
import s from "../demo.module.css";
import a from "./tas.module.css";

function download(name:string,content:string){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob(["\ufeff",content],{type:name.endsWith(".csv")?"text/csv":"text/plain"}));
 link.download="FICTIONAL-"+name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
export default function Tasmania(){
 const [logs,setLogs]=useState<Entry[][]>(()=>samples.map(()=>[]));
 const [index,choose]=useState(0);
 const [reset,ask]=useState(false);
 const c=samples[index],log=logs[index],d=state(c,log);
 const totals=samples.map((item,i)=>state(item,logs[i]));
 const rows=reportRows(logs);
 function update(next:Entry[]){setLogs(logs.map((old,i)=>i===index?next:old));ask(false)}
 return <main className={s.page}>
  <header><strong>MyLearna <span>Governance</span></strong><div className={s.links}>
   <a href="/authority-service/review/demo">General demo</a><a href="/authority-service/review">Exit pilot</a></div></header>
  <div className={s.hero}><div><small>TASMANIA · FICTIONAL CASES ONLY</small>
   <h1>Home education program approvals</h1>
   <p>Rehearse the roles with sample records. No notices are sent. Leaving or refreshing clears the exercise.</p></div></div>
  <dl className={s.metrics}>{Object.entries({"Applications":samples.length,"Provisional now":totals.filter(r=>r.provisional).length,
   "Current reports":totals.filter(r=>r.report).length,"Notices recorded":totals.filter(r=>r.notice).length,
   "Registered":totals.filter(r=>r.registered).length}).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  <div className={s.grid}>
   <article className={s.panel}>
    <label><strong>Choose a case </strong><select className={a.select} value={index} onChange={e=>{choose(Number(e.target.value));ask(false)}}>
     {samples.map((item,i)=><option key={item.id} value={i}>{item.child} · {i===0?"New program":i===1?"Renewal":"Late renewal"}</option>)}</select></label>
    <p>Age {c.age} · Educators: {c.parents}<br/>Program period · {c.period}<br/>Lodged · {c.lodged}</p>
    {d.window&&<blockquote>Current expiry · {c.expiry}<br/>Usual lodgement window · {d.window.opens} to {d.window.closes} inclusive
     <br/><strong>{d.window.status==="late"?"Late application · registrar discretion applies":"Within the 12–15 week window"}</strong></blockquote>}
    <div aria-live="polite"><small>{c.id} / PROGRAM V{d.version} {d.provisional?" / PROVISIONAL ACTIVE":""}</small>
     <h2>{d.stage}</h2>
     {d.complete&&<p>Exercise complete. Review the case file below or select another application.</p>}
    </div>
    {d.stage==="Section 68 assessment"&&<details key={d.version}><summary>Visit and sample findings</summary>
     <p>{c.visit}</p><p className={a.text}>{findings(c,false)}</p>
     {d.version===1&&<p>Choose the amendment scenario to replace the evaluation finding with a gap.</p>}</details>}
    {d.actions.map((opt,i)=><div key={opt.action} className={a.option}>
     <small>{opt.role}</small><p>{opt.body}</p>
     <button className={i===0?s.primary:s.back} onClick={()=>update(apply(c,log,opt.action))}>{opt.title} →</button>
    </div>)}
    <div className={s.row}><button disabled={!log.length} onClick={()=>update(log.slice(0,-1))}>Undo step</button>
     <button disabled={!log.length} onClick={()=>ask(true)}>Reset case</button></div>
    {reset&&<div className={s.confirm}>Clear {c.id} only?<button onClick={()=>update([])}>Clear case</button><button onClick={()=>ask(false)}>Cancel</button></div>}
   </article>
   <aside className={s.panel}><small>CASE HISTORY · {c.id}</small><h2>{c.child}</h2>
    {!log.length&&<p>Recorded actions will appear here. Select a step to review its wording.</p>}
    {[...log].reverse().map((e,i)=><details className={a.entry} key={log.length-i+"-"+e.action+"-"+index}>
     <summary>{log.length-i}. {e.title}</summary><small>{e.role} · v{e.version}</small><p>{e.body}</p>
     {["report","gap"].includes(e.action)&&<p className={a.text}>{findings(c,e.action==="gap")}</p>}
    </details>)}
    <button disabled={!log.length} onClick={()=>download(c.id+".txt",caseFile(c,log))}>Download case file and notices</button>
    <h3>Local process</h3><p>THEAC is the {tas.adviser}. Council advice and officer recommendations inform the registrar’s decision.</p>
    <p>Provisional approval ends on revocation or written final notice. The registrar assesses the final application independently.</p>
    <a href={tas.act} target="_blank" rel="noreferrer">Education Act 2016 · ss 67–71, 79</a><br/>
    <a href={tas.standards} target="_blank" rel="noreferrer">Education Regulations 2017 · Schedule 1</a>
   </aside>
  </div>
  <section className={s.panel}><h2>Tasmania process report</h2>
   <p>Current program versions across this exercise. These counts track simulated steps and do not certify compliance.</p>
   <div className={a.scroll} tabIndex={0} role="region" aria-label="Application status table"><table className={a.table}>
    <thead><tr>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody>
   </table></div>
   <button onClick={()=>download("TAS-status.csv",[headings,...rows].map(r=>r.join(",")).join("\r\n"))}>Download fictional report (CSV)</button>
   <p>Illustrative wording only. Confirm current forms, circumstances, review rights and delegations with the authority before any operational use.</p>
  </section>
 </main>;
}
