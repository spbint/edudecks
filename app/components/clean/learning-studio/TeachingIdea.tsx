"use client";
import {useEffect,useRef,useState} from "react";
import c from "./studio.module.css";

type Session={prompt:(prompt:string,options:{signal:AbortSignal})=>Promise<string>;destroy:()=>void};
type Model={availability:()=>Promise<string>;create:(options:{signal:AbortSignal})=>Promise<Session>};

// Only static curriculum fields and the chosen teaching approach enter the prompt.
export function TeachingIdea({subject,title,stage,approach}:{subject:string;title:string;stage:string;approach:string}){
 const [draft,setDraft]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const running=useRef<AbortController|null>(null);
 useEffect(()=>()=>{running.current?.abort();running.current=null},[]);
 function cancel(){
  running.current?.abort();running.current=null;setBusy(false);setMessage("Draft cancelled.");
 }
 async function suggest(){
  if(running.current)return;
  const controller=new AbortController();
  running.current=controller;
  const {signal}=controller;
  let session:Session|undefined;
  setDraft("");setBusy(true);setMessage("Checking on-device availability…");
  const timer=setTimeout(()=>{if(running.current===controller)cancel()},30000);
  try{
   const model=(window as unknown as {LanguageModel?:Model}).LanguageModel;
   if(!model||await model.availability()!=="available")throw Error();
   if(signal.aborted)return;
   setMessage("Preparing a teaching idea…");
   session=await model.create({signal});
   if(signal.aborted)return;
   const text=await session.prompt([
    "Write a single short, safe five-minute activity for a parent using only paper and a pencil.",
    "Give one example, one question and one alternative way to respond. Use plain Australian English, up to 90 words.",
    "Do not grade, diagnose, label, ask for personal details or include links.",
    "Subject: "+subject,"Curriculum stage: "+stage,"Goal: "+title,"Approach: "+approach
   ].join("\n"),{signal});
   if(signal.aborted)return;
   if(!text.trim()||text.length>1100||/https?:|www\./i.test(text))throw Error();
   setDraft(text.trim());setMessage("AI draft for adult review. Check accuracy and suitability before use.");
  }catch{
   if(!signal.aborted)setMessage("On-device drafting is unavailable. Use the teaching activity above.");
  }finally{
   clearTimeout(timer);
   try{session?.destroy()}catch{/* already released */}
   if(running.current===controller){running.current=null;setBusy(false)}
  }
 }
 return <details className={c.idea}>
   <summary>Another teaching idea</summary>
   <p>Optional on-device AI uses the curriculum goal, subject, stage and teaching approach. It runs only with an available browser model. The draft stays here and is excluded from reports.</p>
   <button type="button" onClick={busy?cancel:suggest}>{busy?"Cancel draft":"Draft an activity"}</button>
   <small role="status">{message}</small>
   {draft&&<><p className={c.copy}>{draft}</p><button type="button" onClick={()=>{setDraft("");setMessage("")}}>Discard idea</button></>}
 </details>
}
