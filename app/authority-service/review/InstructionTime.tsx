"use client";
import {useState} from "react";
import {timePlan,timeProfiles} from "../instructionTime";
import c from "./harmonisation.module.css";

export function InstructionTime({profile}:{profile:string}){
 const [days,setDays]=useState(""),[hours,setHours]=useState(""),[short,setShort]=useState(""),[band,setBand]=useState("");
 if(!timeProfiles.includes(profile))return null;
 const daily=profile==="US-GA"||profile==="US-ND";
 const result=timePlan(profile,Number(days),Math.round(Number(hours)*60),short?Number(short):null,band);
 return <details>
  <summary>Instruction time calculator · {profile}</summary>
  <p>Enter fictional totals for one full school year. This estimate stays in your browser. Confirm partial years, individual exceptions and local calendars separately.</p>
  <div className={c.grid}>
   <label>Instruction days recorded<input type="number" min="1" max="366" value={days} onChange={e=>setDays(e.target.value)}/></label>
   <label>Instruction hours recorded in total<input type="number" min="0" step="0.01" value={hours} onChange={e=>setHours(e.target.value)}/></label>
   {daily&&<label>Shortest day in minutes<input type="number" min="1" max="1440" value={short} onChange={e=>setShort(e.target.value)}/></label>}
   {profile==="US-NE"&&<label>Instruction level<select value={band} onChange={e=>setBand(e.target.value)}>
    <option value="">Select level</option><option value="elementary">K–8</option><option value="secondary">Grades 9–12</option>
   </select></label>}
  </div>
  <div role="status">{result?<>
   {result.targetDays>0&&<p>{result.remainingDays} days remaining against {result.targetDays} days.</p>}
   {result.averageShortfall!==null&&<p>Average {result.average.toFixed(1)} minutes per day. The recorded days are {result.averageShortfall} minutes short of a four-hour average in total.</p>}
   {result.daily>0&&<p>Daily minimum · {result.daily} minutes. {result.shortDay===null?"Enter the shortest day to check this separately.":result.shortDay?"Review short days individually. Extra time on another day does not resolve this check.":"The shortest entered day reaches the time threshold."}</p>}
   {result.minutesLeft!==null&&<p>{Math.floor(result.minutesLeft/60)} hours and {result.minutesLeft%60} minutes remaining against {result.annual} hours.</p>}
  </>:"Enter consistent day and hour totals and select a level where applicable."}</div>
 </details>;
}
