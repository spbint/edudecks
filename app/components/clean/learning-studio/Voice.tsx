"use client";
import {useEffect,useRef,useState} from "react";
type Recognition={
 processLocally:boolean;lang:string;continuous:boolean;interimResults:boolean;
 start:()=>void;stop:()=>void;abort:()=>void;
 onresult:((event:{resultIndex:number;results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;
 onend:(()=>void)|null;onerror:(()=>void)|null;
};
export function Voice({append,active,change}:{append:(text:string)=>void;active:boolean;change:(v:boolean)=>void}){
 const current=useRef<Recognition|null>(null);
 const [status,say]=useState("");
 function clear(){
  const mic=current.current;
  current.current=null;
  if(mic){
   mic.onend=null;mic.onresult=null;mic.onerror=null;
   try{mic.abort()}catch{/* already closed */}
  }
 }
 useEffect(()=>{
  const cancel=()=>{if(current.current){clear();change(false);say("Listening cancelled. Your previous text is unchanged.")}};
  const hide=()=>{if(document.hidden)cancel()};
  window.addEventListener("pagehide",cancel);
  document.addEventListener("visibilitychange",hide);
  return ()=>{clear();window.removeEventListener("pagehide",cancel);document.removeEventListener("visibilitychange",hide)};
 },[change]);
 function start(){
  const Constructor=(window as Window & {SpeechRecognition?:new()=>Recognition}).SpeechRecognition;
  const fallback="On-device dictation is unavailable. Type your observation or use your keyboard’s dictation controls.";
  if(!Constructor){say(fallback);return}
  try{
   const mic=new Constructor();
   if(!("processLocally" in mic)){say(fallback);return}
   mic.processLocally=true;
   if(mic.processLocally!==true){say(fallback);return}
   current.current=mic;mic.lang="en-AU";mic.continuous=false;mic.interimResults=false;
   const parts:string[]=[];
   mic.onresult=e=>{
    if(current.current!==mic)return;
    for(let i=e.resultIndex;i<e.results.length;i++){
     const value=e.results[i][0].transcript.trim();
     if(e.results[i].isFinal&&value){parts[i]=value}
    }
   };
   mic.onend=()=>{if(current.current===mic){const transcript=parts.join(" ").trim();clear();change(false);if(transcript)append(transcript);say(transcript?"Transcript added. Review the text before saving.":"No speech captured. Type or try again.")}};
   mic.onerror=()=>{if(current.current===mic){clear();change(false);say(fallback)}};
   change(true);say("Listening in Australian English. Stop to add text or cancel to discard.");mic.start();
  }catch{clear();change(false);say(fallback)}
 }
 return <div>
  <button type="button" onClick={()=>{if(active){try{current.current?.stop()}catch{clear();change(false);say("Dictation stopped. Check your text.")}}else start()}}>{active?"Stop listening":"Dictate observation"}</button>
  {active&&<button type="button" onClick={()=>{clear();change(false);say("Listening cancelled. Your previous text is unchanged.")}}>Cancel listening</button>}
  <small role="status">{status||"Optional on-device dictation. Only reviewed text can be saved."}</small>
 </div>;
}
