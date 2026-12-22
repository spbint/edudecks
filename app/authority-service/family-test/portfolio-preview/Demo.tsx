"use client";
import FamilyNav from "../FamilyNav";
import s from "../family.module.css";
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
 const [review,preview]=useState(false);
 const [draft,set]=useState<Picked[]>([]);
 return <main>
   <FamilyNav portfolio/>
   <div className={s.intro}><h1 className="family-page-title">Avery’s learning portfolio</h1>
    <p>Try comparing the two Mathematics samples. Drafts clear on refresh.</p></div>
   <LearningTimeline rows={rows} selected={draft} add={x=>{preview(false);set([...draft,x])}}/>
   <section className={s.draft}><h2>Private draft ({draft.length})</h2>
    {!draft.length&&<p>Add up to four eligible samples from the timeline.</p>}
    {draft.map(x=><p key={x.id} style={{marginTop:10}}>{x.title} <button onClick={()=>{preview(false);set(draft.filter(y=>y.id!==x.id))}}>Remove</button></p>)}
    {draft.length>0&&<>
     <button type="button" aria-expanded={review} onClick={()=>preview(!review)}>{review?"Close preview":"Review selected samples"}</button>
     {review&&<article aria-label="Evidence preview">
      <h3>Avery · Harbour Learning</h3>
      <p>Only these fictional samples appear in this preview. Nothing has been sent.</p>
      {draft.map(x=><div key={x.id}><strong>{x.title}</strong> · <time>{x.observed_on}</time><p>{x.body}</p></div>)}
     </article>}
    </>}
   </section>
 </main>;
}
