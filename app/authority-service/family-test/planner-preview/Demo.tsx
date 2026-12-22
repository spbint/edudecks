"use client";
import FamilyNav from "../FamilyNav";
import s from "../family.module.css";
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
 const [portfolio,offer]=useState(false);
 const a=sample("Avery","demo-001"),b=sample("Morgan","demo-002");
 a.evidence={state:"waiting",due:shift(day,2)};a.replies=[shift(day,-1)];a.file.expiry=shift(day,16);
 b.file.intervention="intervene";b.file.deadline=day;b.unacknowledged=1;b.evidence={state:"asked"};
 const data:FamilyData={role:"guardian",today:day,checked:day,items:[a,b]};
 const destinations:Record<Destination,string>={messages:"Messages",queue:"Evidence record",registrations:"Registration and decisions",mapping:"Evidence map",pathways:"Individual arrangements"};
 return <main>
   <FamilyNav/>
   <div className={s.intro}><h1 className="family-page-title">Family planner</h1>
    <p>Choose an action to see where it opens in the signed-in workspace.</p></div>
   {detail&&<div role="status" className={s.notice}>{detail} {portfolio&&<a style={{textDecoration:"underline"}} href="/authority-service/family-test/portfolio">Choose Avery’s samples</a>} <button style={{padding:6,textDecoration:"underline"}} onClick={()=>show("")}>Dismiss</button></div>}
   <FamilyPlanner data={data} navigate={(to,id)=>{offer(id===a.file.id&&to==="queue");show(data.items.find(x=>x.file.id===id)?.file.name+" → "+destinations[to])}}/>
 </main>;
}
