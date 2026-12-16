"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {supabase} from "@/lib/supabaseClient";
import s from "./review.module.css";
import a from "./administration.module.css";

export type Office={id:string;name:string;admin:boolean};
type Named={id:string;name:string};
type Unit={id:string;region:string;department:string};
type Staff=Named & {active:boolean;protected:boolean;team:string|null;eligible:boolean;batch:string|null;open:number;role:"officer"|"supervisor"};
type Summary={scope:"team";region:string;department:string;staff:number;open:number;handover:number};
type Directory={scope:"admin";version:number;teams:Unit[];staff:Staff[];candidates:Named[];pending:number;moved:number;
 policies:{id:string;jurisdiction:string;focus:string;prompt:string}[];
 history:{seq:number;operation:string;actor:string|null;subject:string|null;occurred_at:string}[]};
type Command="read"|"activate"|"assign"|"team"|"suspend"|"handover"|"publish";
const labels:Record<string,string>={team:"Team created",activate:"Officer activated",assign:"Team or permissions changed",
 suspend:"Access suspended",handover:"Cases transferred",publish:"Template published",staff_insert:"Staff record created",
 staff_update:"Staff record updated",staff_delete:"Staff record removed"};
function TeamFields({data,person}:{data:Directory;person?:Staff}){
 return <div className={a.grid}>
 <label>Region and department<select name="team" required defaultValue={person?.team??""}>
 <option value="">Choose a team</option>{data.teams.map(t=><option key={t.id} value={t.id}>{t.region} · {t.department}</option>)}</select></label>
 <label>Permissions<select name="role" defaultValue={person?.role??"officer"}>
 <option value="officer">Officer</option><option value="supervisor">Officer + team totals</option></select></label></div>
}
export function Administration({office,refresh}:{office:Office;refresh:()=>void}){
 return <Panel key={office.id} office={office} refresh={refresh}/>;
}
function Panel({office,refresh}:{office:Office;refresh:()=>void}){
 const [data,set]=useState<Directory|Summary|null>(null);
 const [busy,lock]=useState(false),[note,say]=useState("");
 const epoch=useRef(0),running=useRef(false);
 useEffect(()=>{
  function clear(){epoch.current++;running.current=false;set(null);lock(false);say("")}
  const hide=()=>{if(document.hidden)clear()};
  document.addEventListener("visibilitychange",hide);
  return ()=>{epoch.current++;document.removeEventListener("visibilitychange",hide)};
 },[]);
 async function run(command:Command="read",values:Record<string,unknown>={}){
  if(running.current)return;
  const request=++epoch.current;
  running.current=true;lock(true);say("");
  try{
   const result=await supabase.rpc("authority_administration",{p_authority_id:office.id,p_command:command,
    p_data:{...values,version:data?.scope==="admin"?data.version:undefined}});
   if(request!==epoch.current)return;
   if(result.error||result.data?.scope!==(office.admin?"admin":"team")){
    set(null);say(result.error?.code==="PT409"?"The roster changed. Reload before trying again.":
    command==="handover"?"Handover failed. No assignments changed. Check holds and eligibility. Suspend access separately if needed.":
    "Action unavailable. Check permissions, approval and team details, then reload.");return;
   }
   set(result.data);
   if(command==="handover")say("Transferred "+result.data.moved+" cases. Future schedules to review: "+result.data.pending+". Refresh the dashboard for updated assignments.");
   else if(command!=="read")say(labels[command]+". Refresh the dashboard to update other views.");
  }catch{
   if(request===epoch.current){set(null);say("Result unknown. Reload and check the activity before retrying.")}
  }finally{if(request===epoch.current){running.current=false;lock(false)}}
 }
 function submit(command:Command,extra:Record<string,unknown>={},confirm?:string){
  return (event:FormEvent<HTMLFormElement>)=>{
   event.preventDefault();
   const values=Object.fromEntries(new FormData(event.currentTarget));
   if(!confirm||window.confirm(confirm))void run(command,{...values,...extra});
  };
 }
 const title=office.admin?"Authority administration":"Team workload";
 return <section className={s.card}>
  <div className={s.title}><div><small>{office.name}</small><h2>{title}</h2></div>
   <button className={s.secondary} disabled={busy} onClick={()=>void run()}>{data?"Reload":office.admin?"Manage authority":"View totals"}</button>
   {data&&<button className={s.link} disabled={busy} onClick={()=>{set(null);say("")}}>Close</button>}
  </div>
  <p role="status">{busy?"Checking access…":note}</p>
  {note&&<button className={s.link} disabled={busy} onClick={refresh}>Refresh dashboard</button>}
  {data?.scope==="team"&&<><h3>{data.region} · {data.department}</h3>
   <div className={a.totals}><p><strong>{data.staff}</strong>Active staff</p><p><strong>{data.open}</strong>Open files</p><p><strong>{data.handover}</strong>Awaiting handover</p></div>
   <small>Team totals exclude held files and conflicts of interest.</small></>}
  {data?.scope==="admin"&&<fieldset className={a.panel} disabled={busy} key={data.version}>
   <div className={a.totals}><p><strong>{data.staff.filter(p=>p.active).length}</strong>Active staff</p>
    <p><strong>{data.teams.length}</strong>Teams</p><p><strong>{data.staff.reduce((n,p)=>n+(p.active?0:p.open),0)}</strong>Awaiting handover</p></div>
   <details><summary>Regions and departments</summary>
    {data.teams.map(t=><p key={t.id}>{t.region} · {t.department}</p>)}
    <form onSubmit={submit("team")}><div className={a.grid}><label>Region<input required name="region" maxLength={80}/></label>
    <label>Department<input required name="department" maxLength={80}/></label></div>
    <button className={s.primary}>Create team</button></form>
   </details>
   <details><summary>Staff and permissions</summary>
    <p>Supervisors see team totals. Only assigned officers can review submitted evidence. Registrar access requires separate approval.</p>
    {!data.teams.length?<p>Create a team first.</p>:!data.candidates.length?<p>No independently cleared staff awaiting activation.</p>:
    <form onSubmit={submit("activate",{},"Activate this cleared officer for "+office.name+"?")}>
     <label>Cleared account<select name="user" required defaultValue=""><option value="">Choose account</option>
      {data.candidates.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <TeamFields data={data}/><button className={s.primary}>Activate officer</button>
    </form>}
    {data.staff.map(p=><article key={p.id} className={s.sample}>
     <strong>{p.name}</strong><small>{p.active?"Active":"Suspended"} · {p.open} open · {p.protected?"Registrar":p.role}</small>
     {!p.protected&&p.active&&<>
       {data.teams.length>0&&<form onSubmit={submit("assign",{user:p.id},"Update permissions for "+p.name+"?")}>
        <TeamFields data={data} person={p}/><button className={s.secondary}>Save permissions</button></form>}
       <button type="button" className={s.link} onClick={()=>{if(window.confirm("Suspend "+p.name+" now? Their cases will stay assigned until handover."))void run("suspend",{user:p.id})}}>Suspend access</button>
     </>}
     {!p.protected&&p.open>0&&<form onSubmit={submit("handover",{user:p.id,count:p.open,batch:p.batch},"Transfer all open cases from "+p.name+" and keep their access suspended? Future schedules need review.")}>
      <label>Receiving officer<select name="to" required defaultValue=""><option value="">Choose officer</option>
       {data.staff.filter(x=>x.eligible&&x.id!==p.id).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <button className={s.secondary}>{p.active?"Suspend and transfer cases":"Transfer cases"}</button></form>}
    </article>)}
    <small>Counts exclude held files and conflicts. A restricted case blocks bulk transfer. Use individual reassignment for eligible files.</small>
   </details>
   <details><summary>Jurisdiction requirements</summary>
    <p>Publish a versioned template for officers to use in new requests. Existing requests keep their original wording. Omit personal information.</p>
    <form onSubmit={submit("publish",{},"Publish this template to all officers in "+office.name+"?")}>
     <label>Jurisdiction and policy version<input name="jurisdiction" maxLength={100} required/></label>
     <label>Learning area<input name="focus" required maxLength={80}/></label>
     <label>Evidence requirements<textarea name="prompt" maxLength={800} required/></label>
     <button className={s.primary}>Publish template</button></form>
    {data.policies.map(t=><article key={t.id} className={s.sample}><strong>{t.jurisdiction} · {t.focus}</strong><p>{t.prompt}</p></article>)}
   </details>
   <details><summary>Recent administration activity</summary>
    {data.history.length===0&&<p>No activity recorded yet.</p>}
    {data.history.map(h=><article className={s.sample} key={h.seq}><strong>{labels[h.operation]??"Configuration updated"}</strong>
     <small>{new Date(h.occurred_at).toLocaleString("en-AU")} · {h.actor??"Operations"}{h.subject&&" → "+h.subject}</small></article>)}
   </details>
  </fieldset>}
 </section>;
}

