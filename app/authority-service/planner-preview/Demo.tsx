"use client";
import {useState} from "react";
import {FamilyPlanner} from "../review/FamilyPlanner";
import {shift} from "../planner";
import type {FamilyCase,FamilyData,Destination} from "../family";
function sample(name:string,id:string):FamilyCase{
 return {file:{name,id,authority:"Harbour Learning",phase:"open",version:1,pending:null,outcome:"approve",expiry:null,intervention:null,deadline:null,invited:false},
 evidence:{state:"done"},replies:[],unacknowledged:0,guide:null};
}
export default function Demo({day}:{day:string}){
 const [detail,show]=useState("");
 const a=sample("Avery","demo-001"),b=sample("Morgan","demo-002");
 a.evidence={state:"waiting",due:shift(day,2)};a.replies=[shift(day,-1)];a.file.expiry=shift(day,16);
 b.file.intervention="intervene";b.file.deadline=day;b.unacknowledged=1;b.evidence={state:"asked"};
 const data:FamilyData={role:"guardian",today:day,checked:day,items:[a,b]};
 const destinations:Record<Destination,string>={messages:"Messages",queue:"Evidence record",registrations:"Registration and decisions",mapping:"Evidence map",pathways:"Individual arrangements"};
 return <main style={{background:"var(--ml-canvas)",minHeight:"100vh",padding:"clamp(12px,5vw,64px)",color:"var(--ml-heading)",fontFamily:"var(--ml-font)"}}>
  <div style={{maxWidth:940,margin:"auto"}}>
   <strong>MyLearna · Family dashboard</strong>
   <p>Preview with fictional learners. Choose an action to see where it opens in the signed-in workspace.</p>
   {detail&&<div role="status" style={{padding:14,background:"#fff",borderRadius:10}}>{detail} <button style={{padding:6,textDecoration:"underline"}} onClick={()=>show("")}>Dismiss</button></div>}
   <FamilyPlanner data={data} navigate={(to,id)=>show(data.items.find(x=>x.file.id===id)?.file.name+" → "+destinations[to])}/>
  </div>
 </main>;
}
