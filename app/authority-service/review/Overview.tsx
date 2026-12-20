"use client";
import {useEffect,useState} from "react";
import type {ReviewAction} from "../workspace";
import type {OverviewData} from "../overview";
import s from "./review.module.css";
import a from "./overview.module.css";

export function Overview({reviewAction,register,manage}:{reviewAction:ReviewAction;register:string;manage:()=>void}){
  const [data,setData]=useState<OverviewData|null>(null);
  const [revision,reload]=useState(0);
  const [failed,setFailed]=useState(false);
  const [updated,setUpdated]=useState("");
  useEffect(()=>{
    let alive=true,version=0;
    async function refresh(){
      const current=++version;
      if(document.hidden){setData(null);return}
      try{
        const result=await reviewAction("overview",{});
        if(!alive||current!==version)return;
        if(result.error||!result.data)throw Error();
        setData(result.data as OverviewData);
        setUpdated(new Date().toLocaleTimeString("en-AU",{hour:"2-digit",minute:"2-digit"}));
        setFailed(false);
      }catch{
        if(alive&&current===version){setData(null);setFailed(true)}
      }
    }
    void refresh();
    document.addEventListener("visibilitychange",refresh);
    const timer=window.setInterval(refresh,60000);
    return ()=>{alive=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
  },[revision,reviewAction]);
  if(!data)return failed?<div className={s.alert} role="alert">Authority figures unavailable. <button className={s.link} onClick={()=>reload(n=>n+1)}>Retry</button></div>:<p role="status">Loading authority figures…</p>;
  const {counts:c,total,officers,handover}=data;
  const stages=[
    ["Invitation pending",c.invite],["No request yet",c.new],["Awaiting evidence",c.waiting],
    ["Follow-up sent",c.asked],["Ready for review",c.ready],["Outcome recorded",c.done]
  ] as const;
  return <>
    <div className={s.title}><div><h1>Authority overview</h1>
      <p>All open enrolments visible to you · Updated {updated}</p></div>
      <a href={register} className={s.primary}>Register learner</a></div>
    <dl className={a.metrics}>
      <div><dt>Open enrolments</dt><dd>{total}</dd></div>
      <div><dt>Awaiting family</dt><dd>{c.waiting+c.asked}</dd></div>
      <div><dt>Ready for review</dt><dd>{c.ready}</dd></div>
      <div><dt>Outcome recorded</dt><dd>{c.done}</dd></div>
    </dl>
    <div className={s.columns}>
      <section className={s.card}><h2>Review stages</h2>
        {!total&&<p>Register a learner to start the first review.</p>}
        {stages.map(([label,count])=><div key={label} className={a.stage}>
          <div><span>{label}</span><strong>{count}</strong></div>
          <div aria-hidden="true"><i style={{width:(total?100*count/total:0)+"%"}}/></div>
        </div>)}
        <small>Each enrolment appears once, at its latest stage. An outcome records a review decision. It does not certify compliance.</small>
      </section>
      <section className={s.card}><h2>Officer workload</h2>
        <table className={a.table}><thead><tr><th>Active staff</th><th>Files</th><th>Ready</th></tr></thead>
          <tbody>{officers.map((o,i)=><tr key={i}><th scope="row">{o.name}</th><td>{o.files}</td><td>{o.ready}</td></tr>)}</tbody>
        </table>
        {handover>0&&<p role="status">Awaiting handover · {handover}</p>}
        <button className={s.link} onClick={manage}>Manage assignments and connections →</button>
      </section>
    </div>
    <p className={s.note}>Closed enrolments, held files and conflicts of interest are excluded. Figures refresh every minute.</p>
  </>;
}
