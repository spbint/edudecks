"use client";
import {useEffect,useState,useRef} from "react";
import a from "./cases.module.css";
import s from "../review/demo/demo.module.css";

type Setup={role:string;authority:string;revision:number;stage:string;actions:string[];
 roster:Record<string,boolean>|null;count:number|null;latest:string|null;expires:string|null};
type Call=(command:string,expected:number|null)=>Promise<{data:unknown;error:string|null}>;
const roles:Record<string,string>={registrar:"Registrar",officer:"Registration officer",council:"THEAC reviewer",family:"Family"};
const buttons:Record<string,string>={start:"Start rehearsal",accept:"Accept my assignment",open:"Create family invitation",replace:"Replace invitation",stop:"End rehearsal"};
const messages:Record<string,string>={
 prepared:"Start when you are ready. This opens sign-in for the agreed accounts. No emails are sent automatically.",
 staff:"The officer and THEAC reviewer each sign in, verify their authenticator and accept their assignment here. Refresh after both have joined.",
 ready:"Both reviewers have joined. Create a single invitation for Robin Example using the agreed family address.",
 invited:"The family must open the invitation link and accept it with the agreed account. Replacing the link invalidates the previous one.",
 active:"The family has accepted. Open the case below to continue. Council access opens on referral and ends when advice is submitted.",
 blocked:"The case is unavailable. Check the hold, closure and account permissions before continuing.",
 stopped:"The rehearsal has ended. Its history has been preserved.",
 pending:"Accept this assignment for the fictional rehearsal only. No general office permissions will be added.",
 joined:"Assignment accepted. Refresh your queue when the next task is ready."
};
export default function Intake({initial,call}:{initial:Setup;call:Call}){
 const [setup,set]=useState<Setup|null>(initial);
 const [busy,lock]=useState(false);
 const [notice,note]=useState("");
 const [link,show]=useState("");
 const epoch=useRef(0);
 useEffect(()=>{
  const clear=()=>{if(document.hidden){epoch.current++;show("");set(null);lock(false);note("Refresh to check your access again.")}};
  document.addEventListener("visibilitychange",clear);
  return ()=>{epoch.current++;document.removeEventListener("visibilitychange",clear)};
 },[]);
 async function run(command:string){
  if(busy)return;
  if(command==="stop"&&!confirm("End this fictional rehearsal and close access? This cannot be undone from this screen."))return;
  if(command==="replace"&&!confirm("Invalidate the previous invitation and create a new link?"))return;
  if(command==="status"){location.reload();return}
  const attempt=++epoch.current;
  lock(true);show("");note("");
  try{
   const reply=await call(command,setup?.revision??null);
   if(epoch.current!==attempt)return;
   if(reply.error)throw Error(reply.error);
   const result=reply.data as {token?:string};
   if(!result.token){location.reload();return}
   if(!/^[a-f0-9]{64}$/.test(result.token))throw Error();
   const fresh=await call("status",null);
   if(epoch.current!==attempt)return;
   const next=fresh.data as Setup|null;
   if(fresh.error||next?.stage!=="invited"||next.revision!==(setup?.revision??0)+1)throw Error();
   set(next);show(location.origin+"/authority-service/access#invite="+result.token);
  }catch(e){
   if(epoch.current!==attempt)return;
   set(null);note(e instanceof Error&&e.message==="PT409"?"Setup changed. Refresh before continuing.":"Unable to confirm the change. Refresh and check the status before trying again.");
  }finally{if(epoch.current===attempt)lock(false)}
 }
 return <section className={a.intake} aria-label="Rehearsal setup">
  <div className={s.panel}>
   {setup&&<>
    <small>FICTIONAL REHEARSAL · {roles[setup.role]}</small>
    <h2>{setup.authority}</h2>
    <p>{setup.role==="family"&&setup.stage==="pending"?"Open the registrar’s private invitation link to accept your enrolment.":messages[setup.stage]}</p>
    {setup.roster&&<ul className={a.roster}>{Object.entries(roles).map(([key,label])=>
     <li key={key}><strong>{label}</strong><span>{setup.roster?.[key]?"Joined":"Pending"}</span></li>)}</ul>}
    {setup.expires&&<p>Invitation expires {new Date(setup.expires).toLocaleString("en-AU",{timeZone:"Australia/Hobart"})} Hobart.</p>}
    {setup.count!==null&&<p>{setup.count} saved case actions{setup.latest&&" · Latest action — "+setup.latest}</p>}
    {link&&<div className={a.invite}>
     <label>Private family link<input readOnly value={link} onFocus={e=>e.target.select()}/></label>
     <p>Copy before switching tabs. Share only with the assigned family. The link disappears when you leave this tab.</p>
     <button onClick={async()=>{try{await navigator.clipboard.writeText(link);note("Invitation copied.")}catch{note("Select the link and copy it manually.")}}}>Copy private link</button>
     <button onClick={()=>{show("");note("")}}>Hide link</button>
    </div>}
    {setup.actions.map(cmd=><button className={cmd==="stop"?a.stop:s.primary} disabled={busy} key={cmd} onClick={()=>void run(cmd)}>{buttons[cmd]}</button>)}
   </>}
   <button disabled={busy} onClick={()=>void run("status")}>Refresh setup and cases</button>
   <p role="status">{busy?"Checking assignment…":notice}</p>
  </div>
 </section>;
}
