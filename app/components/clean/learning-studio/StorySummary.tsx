import type {Sample} from "./model";
import c from "./studio.module.css";
export function StorySummary({selected,day}:{selected:Sample[];day:(date:string)=>string}){
 if(!selected.length)return null;
 const days=new Set(selected.map(s=>s.date));
 const first=selected[0],last=selected[selected.length-1];
 const labelled=selected.filter(s=>s.level);
 return <section aria-label="Selected evidence overview" className={c.summaryBox}>
  <strong>{days.size} {days.size===1?"observation day":"observation days"} · {day(first.date)}{days.size>1?" – "+day(last.date):""}</strong>
  <p>Help recorded for {labelled.length} of {selected.length} examples. Missing details stay unclassified.</p>
  {days.size>1&&<details>
   <summary>Compare first and latest work</summary>
   <div className={c.grid}>{[first,last].map(row=><div key={row.id}>
    <small>{day(row.date)}</small><strong>{row.title}</strong>
    <p className={c.copy}>{row.text}</p>
   </div>)}</div>
   <p>What changed in the task, strategy or support? Use the family reflection to describe the difference.</p>
  </details>}
 </section>
}
