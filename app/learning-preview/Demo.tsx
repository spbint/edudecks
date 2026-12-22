"use client";
import {useState} from "react";
import {practiceStore,type CycleStore} from "@/app/components/clean/learning-studio/cycles";
import Studio from "@/app/components/clean/learning-studio/Studio";
import type {Goal,Sample} from "@/app/components/clean/learning-studio/model";

const maths:Goal={id:"fractions",subject:"Mathematics",strand:"Number",stage:"Year 3",title:"Find a quarter of a collection",
 description:"Share 12 counters across four plates. Ask how we know each plate holds a quarter. Try again with 20 counters.",
 reason:"Avery can share into equal groups. Connecting one group with the fraction symbol is the next step."};
const english:Goal={id:"letter",subject:"English",strand:"Writing",stage:"Year 3",title:"Give reasons for a request",
 description:"Write a short letter asking the library to hold a seed swap. Explain who it helps and why.",
 reason:"The first letter made a clear request. Add a reason that matters to the reader."};
const goals:Record<string,Goal[]>={Avery:[maths,english],Morgan:[english]};
const examples=[
 ["02","Sharing apples","Avery shared eight apples between four baskets with a prompt."],
 ["04","Folding paper","Folded a square twice and shaded one part."],
 ["08","Garden beds","Pointed to one of four equal rows and called it a quarter."],
 ["11","Counters","Made four groups of three and checked by counting back."],
 ["14","Practice note","Portfolio-only example. Try larger counters."],
 ["16","Harvest","Shared 20 tomatoes equally and labelled one basket ¼ without help."]
];
const initial:Record<string,Sample[]>={
 Avery:examples.map(([day,title,text])=>({id:day,date:"2026-01-"+day,title,text,goal:maths.id,level:day==="16"?"solo":day==="11"?"cue":day==="02"?"model":undefined,report:day!=="14"})),
 Morgan:[
 {id:"plan",date:"2026-12-15",title:"Planning the letter",text:"Morgan chose a reason after a shared example.",level:"model",goal:english.id,report:true},
 {id:"reason",date:"2026-12-18",title:"Giving a reason",text:"A sentence starter helped Morgan explain the benefit to readers.",level:"cue",goal:english.id,report:true},
 {id:"seed",date:"2026-01-12",title:"Library letter",text:"Morgan asked the librarian for a seed swap.",goal:english.id,report:true}]
};
export default function Demo(){
 const [name,setName]=useState("Avery");
 const [stores]=useState<Record<string,CycleStore>>(()=>({Avery:practiceStore(),Morgan:practiceStore()}));
 const [work,update]=useState(initial);
 return <main style={{background:"#f6f7fe",minHeight:"100vh",padding:"clamp(10px,4vw,48px)",color:"#17204b",font:"16px/1.5 var(--ml-font,system-ui)"}}>
  <div style={{maxWidth:950,margin:"auto"}}>
   <h1 style={{fontSize:26,fontWeight:750}}>MyLearna Homeschool</h1>
   <p>Fictional preview only. Open Individual plan and choose a past baseline date to try a follow-up today. Switching learners clears drafts. Refresh to reset all examples.</p>
   <label>Fictional learner <select style={{margin:"10px 0 20px",padding:10,background:"white",borderRadius:8,border:"1px solid #8290ab"}} value={name} onChange={e=>setName(e.target.value)}>{Object.keys(goals).map(n=><option key={n}>{n}</option>)}</select></label>
   <Studio cycles={stores[name]} key={name} demo name={name} goals={goals[name]} samples={work[name]} save={async note=>{
    const entry={...note,id:crypto.randomUUID(),title:"Practice observation"};
    update(old=>({...old,[name]:[...old[name],entry]}));
   }}/>
  </div>
 </main>
}
