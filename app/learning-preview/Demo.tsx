"use client";
import {useState} from "react";
import {practiceStore,type CycleStore} from "@/app/components/clean/learning-studio/cycles";
import FamilyWeek from "@/app/components/clean/learning-studio/FamilyWeek";
import type {Destination} from "@/app/components/clean/learning-studio/week";
import {resolveStudio} from "@/app/components/clean/learning-studio/navigation";
import Studio from "@/app/components/clean/learning-studio/Studio";
import type {Goal,Sample} from "@/app/components/clean/learning-studio/model";

const maths:Goal={id:"fractions",subject:"Mathematics",strand:"Number",stage:"Year 3",title:"Find a quarter of a collection",
 description:"Share 12 counters across four plates. Ask how we know each plate holds a quarter. Try again with 20 counters.",
 reason:"Avery can share into equal groups. Connecting one group with the fraction symbol is the next step."};
const english:Goal={id:"letter",subject:"English",strand:"Writing",stage:"Year 3",title:"Give reasons for a request",
 description:"Write a short letter asking the library to hold a seed swap. Explain who it helps and why.",
 reason:"The first letter made a clear request. Add a reason that matters to the reader."};
const goals:Record<string,Goal[]>={Avery:[{...maths,judgement:"Secure"},english],Morgan:[english]};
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
const writing={goal:english.id,title:english.title,measure:"A reason that supports a request",strategy:"Model a short letter",total:10,target:8,revision:2};
export default function Demo({query=""}:{query?:string}){
 const [start]=useState(()=>resolveStudio(new URLSearchParams(query),Object.keys(goals),id=>[maths.id,english.id].includes(id)));
 const [fresh,reset]=useState(true);
 const requested=start&&typeof start==="object"&&fresh?start:undefined;
 const [jump,go]=useState<(Destination&{version:number})|undefined>();
 const [name,setName]=useState(requested?.learner||"Avery");
 const [stores]=useState<Record<string,CycleStore>>(()=>({Avery:practiceStore([
  {...writing,id:"current",started:"2026-12-10",due:"2026-12-24",baseline:5,checks:[{date:"2026-12-18",score:8,note:"Chose a reason"}],outcome:null,reflection:null},
  {...writing,id:"prior",started:"2026-11-01",due:"2026-11-30",baseline:3,checks:[{date:"2026-11-26",score:5,note:"With a model"}],outcome:"Adapt",reflection:"Repeat with a different reader"}
 ]),Morgan:practiceStore()}));
 const [work,update]=useState(initial);
 if(start==="unavailable"||(requested?.goal&&!goals[name]?.some(g=>g.id===requested.goal)))return <main><p role="alert">Learning link unavailable</p><a href="/learning-preview">Choose a fictional learner</a></main>;
 return <main style={{background:"#f6f7fe",minHeight:"100vh",padding:"clamp(10px,4vw,48px)",color:"#17204b",font:"16px/1.5 var(--ml-font,system-ui)"}}>
  <div style={{maxWidth:950,margin:"auto"}}>
   <nav aria-label="Studio navigation" style={{display:"flex",flexWrap:"wrap",gap:20,fontWeight:650,marginBottom:22}}>
    <a href="/">← MyLearna Homeschool</a><a href="/demo">Family demo</a><a href="/pricing">Pricing</a><a href="/login">Sign in</a>
   </nav>
   <h1 style={{fontSize:"clamp(26px,4vw,36px)",fontWeight:750}}>Learning Studio</h1>
   <p>Try a fictional family’s week, record an observation or explore an individual plan. Use made-up details only. Switching learners clears drafts. Refresh to reset the examples.</p>
   <FamilyWeek initialOpen={requested?.view==="week"} people={Object.keys(goals).map(id=>({id,name:id}))}
    load={async id=>({evidence:{samples:work[id],goals:goals[id]},cycles:await stores[id].list()})}
    open={target=>{reset(false);go(old=>({...target,version:(old?.version??0)+1}));setName(target.learner)}}/>
   <label>Fictional learner <select style={{margin:"10px 0 20px",padding:10,background:"white",borderRadius:8,border:"1px solid #8290ab"}} value={name} onChange={e=>{reset(false);go(undefined);setName(e.target.value)}}>{Object.keys(goals).map(n=><option key={n}>{n}</option>)}</select></label>
   <Studio cycles={stores[name]} initialView={requested?.view} destination={jump??(requested?.goal?{goal:requested.goal}:undefined)} key={name+(jump?.version??0)} demo name={name} goals={goals[name]} samples={work[name]} save={async note=>{
    const entry={...note,id:crypto.randomUUID(),title:"Practice observation"};
    update(old=>({...old,[name]:[...old[name],entry]}));
   }}/>
  </div>
 </main>
}
