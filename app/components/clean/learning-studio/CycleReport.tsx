import {useRef} from "react";
import {achievement,reminder,type Cycle} from "./cycles";
import c from "./studio.module.css";

export function CycleReport({cycle:x,name,today}:{cycle:Cycle;name:string;today:string}){
  const report=useRef<HTMLElement>(null);
  function print(){
    const frame=document.createElement("iframe");
    frame.title="Print learning plan";
    frame.style.cssText="position:fixed;width:1px;height:1px;bottom:0;right:0;border:none";
    document.body.appendChild(frame);
    const w=frame.contentWindow;
    if(!w||!report.current){frame.remove();return}
    const doc=w.document;
    doc.title="MyLearna learning plan";
    const style=doc.createElement("style");
    style.textContent="@page{margin:18mm}body{font:12pt/1.5 Arial;color:#17204b;overflow-wrap:anywhere}h4{font-size:19pt}li,p{break-inside:avoid}small{font-size:10pt}progress{display:none}";
    doc.head.append(style);
    doc.body.append(report.current.cloneNode(true));
    w.onafterprint=()=>frame.remove();
    w.focus();w.print();
    setTimeout(()=>frame.remove(),120000);
  }
  return <>
    <article className={c.highlight} ref={report}>
      <small>MyLearna · Individual learning plan · {today}</small>
      <h4>{name} · {x.title}</h4>
      <p>{reminder(x,today)} · Review date {x.due}</p>
      <p><strong>Measure</strong> {x.measure}</p>
      <p><strong>Target</strong> {x.target} correct out of {x.total} by {x.due}</p>
      <p><strong>Teaching plan</strong> {x.strategy}</p>
      <ol className={c.results}>
        {[{date:x.started,score:x.baseline,note:"Baseline"},...x.checks].map(r=>
          <li key={r.date}>{r.date} · <strong>{r.score} / {x.total}</strong> {r.note}
            <progress aria-label={"Correct responses on "+r.date} max={x.total} value={r.score}/>
          </li>)}
      </ol>
      <p><strong>{achievement(x)}</strong></p>
      {x.outcome&&<p><strong>Review · {x.outcome}</strong> {x.reflection}</p>}
    </article>
    <button type="button" onClick={print}>Print plan and progress</button>
  </>;
}
