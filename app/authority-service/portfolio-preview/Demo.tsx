"use client";
import {useState} from "react";
import {exclude,rank,type Picked} from "../evidenceMap";
import {LearningTimeline} from "../review/LearningTimeline";
const examples=[
 ["2026-12-16","Sharing the harvest","Avery drew equal groups to divide 24 tomatoes between six baskets. After checking with multiplication, Avery explained why each basket held four."],
 ["2026-12-08","A letter to the library","After reading the first draft aloud, Avery revised the opening to explain why the library should host a seed swap."],
 ["2026-11-26","Tracking germination","Avery observed five seedlings each morning and used the results of the experiment to explain how their growth changed."],
 ["2026-11-14","Building a seed tray","Avery designed a prototype tray and adjusted the drainage holes after testing it with water."],
 ["2026-11-05","A garden in watercolour","Avery mixed colours and used a second painting to show the shadows beneath the leaves."],
 ["2026-10-20","Counting in groups","Avery solved a multiplication problem by counting the seeds one by one, then grouped them in fours with a prompt."],
 ["2026-09-30","First garden sketch","Avery labelled a drawing of the garden beds and marked where sunlight reached each bed."]
];
const rows=examples.map(([observed_on,title,body],i)=>{
 const x={id:String(i),observed_on,title,body,updated_at:observed_on+"T00:00:00Z"};
 return {x,reason:exclude(x,"2026-12-22",{start:"2026-10-01"},["3"],[]),...rank(x,"",[])};
});
export default function Demo(){
 const [draft,set]=useState<Picked[]>([]);
 return <main style={{padding:"clamp(12px,4vw,48px)",minHeight:"100vh",background:"var(--ml-canvas)",color:"var(--ml-heading)",fontFamily:"var(--ml-font)"}}>
  <div style={{maxWidth:960,margin:"auto"}}>
   <h1 style={{fontSize:22}}>MyLearna · Avery’s learning portfolio</h1>
   <p style={{margin:"10px 0 20px"}}>Fictional preview · Try comparing the two Mathematics samples. Drafts clear on refresh.</p>
   <LearningTimeline rows={rows} selected={draft} add={x=>set([...draft,x])}/>
   <section style={{padding:20,borderRadius:16,background:"white"}}><h2>Private draft ({draft.length})</h2>
    {!draft.length&&<p>Add up to four eligible samples from the timeline.</p>}
    {draft.map(x=><p key={x.id} style={{marginTop:10}}>{x.title} <button style={{color:"var(--ml-accent)",textDecoration:"underline",padding:6}} onClick={()=>set(draft.filter(y=>y.id!==x.id))}>Remove</button></p>)}
   </section>
  </div>
 </main>;
}
