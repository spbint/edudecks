"use client";
import {useState} from "react";
import {timePlan,timeProfiles,missouriPlan,iowaPlan,indianaPlan} from "../instructionTime";
import c from "./harmonisation.module.css";

export function InstructionTime({profile}:{profile:string}){
 const [days,setDays]=useState(""),[hours,setHours]=useState(""),[short,setShort]=useState(""),[band,setBand]=useState("");
 if(independentPlans[profile])return <IndependentTime key={profile} profile={profile}/>;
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

const independentPlans:Record<string,{scope:string;fields:string[]}>={
 "US-MO":{scope:"Ordinary Missouri home school, under age 16 only. Enter each subtotal within the previous total.",fields:["Total hours","Core hours within total","Core hours at regular home school location"]},
 "US-IA":{scope:"Iowa competent private instruction only. Independent private instruction has a separate pathway.",fields:["Quarter 1 days","Quarter 2 days","Quarter 3 days","Quarter 4 days"]},
 "US-IN":{scope:"Indiana instruction in one school year. Count each day once, including days before transfer.",fields:["Prior school days","Home instruction days"]}
};

function IndependentTime({profile}:{profile:string}){
 const [values,setValues]=useState<Record<string,string>>({});
 const plan=independentPlans[profile];
 const numbers=plan.fields.map(label=>values[label]?Number(values[label]):NaN);
 const [a,b,d]=numbers;
 const mo=profile==="US-MO"?missouriPlan(a,b,d):null;
 const ia=profile==="US-IA"?iowaPlan(numbers):null;
 const ind=profile==="US-IN"?indianaPlan(a,b):null;
 return <details>
  <summary>Instruction time calculator · {profile}</summary>
  <p>{plan.scope} Use fictional figures. Estimates stay in this view.</p>
  <div className={c.grid}>{plan.fields.map(label=><label key={label}>{label}
   <input type="number" min="0" step={profile==="US-MO"?"0.01":"1"} value={values[label]??""}
    onChange={e=>setValues({...values,[label]:e.target.value})}/>
  </label>)}</div>
  <div role="status">{mo?<>
    <p>Hours remaining by category · total {+mo.deficits[0].toFixed(2)}, core {+mo.deficits[1].toFixed(2)}, core at the regular location {+mo.deficits[2].toFixed(2)}.</p>
    <p>At least {+mo.minimum.toFixed(2)} additional hours if all are core instruction at the regular location.</p>
   </>:ia?<>
    <p>{ia.total} days recorded against 148. Each quarter needs 37 days.</p>
    <p>{ia.missing.map((n,i)=>"Q"+(i+1)+" · "+n+" days short").join(" / ")}</p>
   </>:ind!==null?<p>{ind} days remaining against 180.</p>:<p>Enter all figures and check that the totals are consistent.</p>}</div>
 </details>;
}
