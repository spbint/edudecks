"use client";
import {useState} from "react";
import {Journey,Notifications} from "../review/FamilyCentre";
import {PlanBuilder} from "../review/PlanBuilder";
import {FamilyPlanner} from "../review/FamilyPlanner";
import {shift} from "../planner";
import type {FamilyCase,FamilyData,Destination} from "../family";
function sample(name:string,id:string):FamilyCase{
 return {file:{name,id,authority:"Harbour Learning",phase:"open",version:1,pending:null,outcome:"approve",expiry:null,intervention:null,deadline:null,invited:false},
 evidence:{state:"done"},replies:[],unacknowledged:0,guide:null};
}
export default function Demo({day}:{day:string}){
 const [selected,select]=useState(0);
 const [plan,update]=useState("");
 const [detail,show]=useState("");
 const a=sample("Avery","demo-001"),b=sample("Morgan","demo-002");
 a.evidence={state:"waiting",due:shift(day,2)};a.replies=[shift(day,-1)];a.file.expiry=shift(day,16);
 b.file.intervention="intervene";b.file.deadline=day;b.unacknowledged=1;b.evidence={state:"asked"};
 const data:FamilyData={role:"guardian",today:day,checked:day,items:[a,b]};
 const destinations:Record<Destination,string>={messages:"Messages",queue:"Evidence record",registrations:"Registration and decisions",mapping:"Evidence map",pathways:"Individual arrangements"};
 const item=data.items[selected];
 const navigate=(to:Destination,id:string)=>show(data.items.find(x=>x.file.id===id)?.file.name+" → "+destinations[to]);
 return <main style={{background:"var(--ml-canvas)",minHeight:"100vh",padding:"clamp(12px,5vw,64px)",color:"var(--ml-heading)",fontFamily:"var(--ml-font)"}}>
  <div style={{maxWidth:940,margin:"auto"}}>
   <strong>MyLearna · Family dashboard</strong>
   <p>Preview with fictional learners. Choose an action to see where it opens in the signed-in workspace.</p>
   {detail&&<div role="status" style={{padding:14,background:"#fff",borderRadius:10}}>{detail} <button style={{padding:6,textDecoration:"underline"}} onClick={()=>show("")}>Dismiss</button></div>}
   <Notifications data={data} navigate={navigate}/>
   <FamilyPlanner data={data} navigate={navigate}/>
   <label>Explore a learner’s progress <select value={selected} onChange={e=>{select(Number(e.target.value));update("");show("")}}>
    {data.items.map((x,i)=><option key={x.file.id} value={i}>{x.file.name}</option>)}
   </select></label>
   <Journey key={item.file.id} item={item} today={day} navigate={navigate} action={async()=>({data:{
    id:item.file.id,version:2,linked:selected===0,rows:[{label:"1 of 2 examples",met:false},{label:"Parent reflection",met:true}]},error:null})}/>
   {selected===0&&<><PlanBuilder file={item.file} renew plan={plan} update={update}/>
    {plan&&<p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>Fictional response · No submission available{"\n"}{plan}</p>}</>}
  </div>
 </main>;
}

