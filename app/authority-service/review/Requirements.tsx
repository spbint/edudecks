import type {Review} from "./ReviewDesk";
type Sample={observed_on:string;body:string};
type Response={samples?:Sample[];statement?:string;text?:string};
const pattern=/\n\nEvidence checklist · ([1-4]) examples?( · Parent reflection)?( · Learner reflection)?(?: · (\d{4}-\d\d-\d\d) to (\d{4}-\d\d-\d\d))?$/;
export function makeRequest(f:FormData){
 const prompt=String(f.get("prompt")||"").trim();
 const count=Number(f.get("number"));
 const start=String(f.get("start")||""),end=String(f.get("end")||"");
 if(!prompt||pattern.test(prompt))throw Error("Enter the request in your own words and use the checklist controls below.");
 if(!count)return prompt;
 if(!!start!==!!end||start>end)throw Error("Enter both period dates in order or leave both blank.");
 const result=prompt+"\n\nEvidence checklist · "+count+" example"+(count===1?"":"s")+
 (f.has("parent")?" · Parent reflection":"")+(f.has("student")?" · Learner reflection":"")+(start?" · "+start+" to "+end:"");
 if(result.length>800)throw Error("Shorten the request by "+(result.length-800)+" characters to include the checklist.");
 return result;
}
export function requirements(review:Review){
 const requests=review.events.filter(x=>x.action==="request").sort((a,b)=>a.version-b.version);
 const latest=requests[requests.length-1];
 const m=latest?.data.prompt?.match(pattern);
 return m?{count:Number(m[1]),parent:!!m[2],student:!!m[3],start:m[4],end:m[5],version:latest.version}:null;
}
export function coverage(review:Review,draft?:Response){
 const req=requirements(review);
 if(!req)return [];
 const supplied:Response[]=review.events.filter(e=>e.version>req.version&&["submit","reply"].includes(e.action)).map(e=>e.data);
 if(draft)supplied.push(draft);
 const work=supplied.flatMap(e=>e.samples||[]);
 const eligible=work.filter(x=>!x.body.startsWith("Reviewed PDF")&&!x.body.startsWith("Calendar · planned only")&&(!req.start||x.observed_on>=req.start&&x.observed_on<=req.end));
 const text=[...supplied.map(e=>e.statement||e.text),...eligible.map(x=>x.body)].join("\n");
 const rows=[{label:eligible.length+" of "+req.count+" examples"+(req.start?" · "+req.start+" to "+req.end:""),met:eligible.length>=req.count}];
 if(req.parent)rows.push({label:"Parent reflection",met:/^Parent reflection:[ \t]*\S/im.test(text)});
 if(req.student)rows.push({label:"Learner reflection",met:/^(?:Student|Learner) reflection:[ \t]*\S/im.test(text)});
 return rows;
}
export function Checklist({review,draft}:{review:Review;draft?:Response}){
 const rows=coverage(review,draft);
 if(!rows.length)return null;
 return <div><h3>{draft?"Including this submission":"Evidence checklist"}</h3>
  {rows.map(x=><p key={x.label}><strong>{x.met?"Included":"Outstanding"}</strong> · {x.label}</p>)}
  <small>Based on dates and labelled text. Check PDFs and photos manually. The officer decides whether the evidence is sufficient.</small></div>
}
export function Reflections({review,initial}:{review:Review;initial?:{parentNote?:string;studentNote?:string}}){
 const req=requirements(review);
 return <>{req?.parent&&<label>Parent reflection<textarea name="parentNote" defaultValue={initial?.parentNote} rows={2} maxLength={2000}/></label>}
  {req?.student&&<label>Learner reflection<textarea name="studentNote" defaultValue={initial?.studentNote} rows={2} maxLength={2000}/></label>}</>
}
export function withNotes(f:FormData,note:string){
 const parent=String(f.get("parentNote")||"").trim(),student=String(f.get("studentNote")||"").trim();
 return [note,parent&&"Parent reflection: "+parent,student&&"Learner reflection: "+student].filter(Boolean).join("\n\n");
}
