import type {Sample,Topic,rank,fingerprint,periodIssue} from "./evidenceMap";
import type {Details} from "./pathways";

export type Context={token:unknown;today:string;profile:string|null;day:string|null;zone:string|null;
 projection:null|{coverage:Topic[];arrangements:Details[]}};
type Event={action:string;version:number;at:string;data:{samples?:Sample[];text?:string;statement?:string;
 focus?:string;prompt?:string;finding?:string;reason?:string}};
type Checklist={count:number;parent:boolean;student:boolean;start?:string;end?:string};
type Cycle={request:Event;events:Event[];check:Checklist|null};
type Tools={rank:typeof rank;fingerprint:typeof fingerprint;periodIssue:typeof periodIssue};

export function cycles<T extends Event>(events:T[],check:(e:T)=>Checklist|null){
 const list:Cycle[]=[];
 for(const e of events){
  if(e.action==="request")list.push({request:e,events:[],check:check(e)});
  else if(list.length)list[list.length-1].events.push(e);
 }
 return list;
}

export function analyse(cycle:Cycle,files:Record<number,number>,today:string,tools:Tools){
 const {request,events,check}=cycle;
 const responses=events.filter(e=>e.action==="submit"||e.action==="reply");
 const seen=new Set<string>();
 const samples=responses.flatMap(e=>(e.data.samples??[]).map((sample,i)=>{
  const key=tools.fingerprint(sample);
  const issue=tools.periodIssue(sample,today,check??{})||(seen.has(key)?"Repeated observation on the same date":"");
  if(!issue)seen.add(key);
  const match=tools.rank(sample,request.data.focus??"",[]);
  return {sample,ref:"R"+e.version+"."+ (i+1),version:e.version,issue,match};
 }));
 const eligible=samples.filter(x=>!x.issue);
 const text=[...responses.map(e=>e.data.statement||e.data.text||""),...eligible.map(x=>x.sample.body)].join("\n");
 const parent=/^Parent reflection:[ \t]*\S/im.test(text);
 const student=/^(?:Learner|Student) reflection:[ \t]*\S/im.test(text);
 const remaining=check?Math.max(0,check.count-eligible.length):0;
 const checks=check?[
  {label:eligible.length+" of "+check.count+" distinct examples",met:remaining===0},
  ...(check.parent?[{label:"Parent reflection",met:parent}]:[]),
  ...(check.student?[{label:"Learner reflection",met:student}]:[])
 ]:[];
 const areas=[...new Set(eligible.flatMap(x=>x.match.hits.map(h=>h.area)))];
 const outcome=events.find(e=>e.action==="record")?.data;
 const attachments=responses.reduce((sum,e)=>sum+(files[e.version]??0),0);
 const focus=request.data.focus??"";
 const focused=eligible.filter(x=>x.match.related.length||x.match.overlap.length);
 return {request,focus,check,checks,remaining,parent,student,areas,samples,eligible,focused,attachments,outcome,
  responses:responses.length,questions:events.filter(e=>e.action==="question").map(e=>e.data.text),
  manual:attachments>0||samples.some(x=>!!x.issue||x.match.brief)};
}
export type Analysis=ReturnType<typeof analyse>;

export function advice(a:Analysis,context:Context,tools:Tools){
 const coverage=context.projection?.coverage??[];
 const arrangements=context.projection?.arrangements??[];
 const exempt=coverage.filter(x=>x.status==="outside").map(x=>x.area);
 const focusAreas:string[]=tools.rank({title:a.focus,body:"",observed_on:""},a.focus,[]).hits.map(x=>x.area);
 const conflict=focusAreas.some(x=>exempt.includes(x));
 const conditional=arrangements.some(x=>x.kind!=="area");
 const groups=[...new Set([...coverage.map(x=>x.area),...a.areas])].map(area=>({
  area,exempt:exempt.includes(area),target:focusAreas.includes(area),
  refs:a.eligible.filter(x=>x.match.hits.some(h=>h.area===area)).map(x=>x.ref)
 }));
 const questions:string[]=[];
 const flags:string[]=[];
 if(context.profile&&!context.projection)flags.push("The mapped profile is unavailable. Verify the current arrangements with the registrar.");
 if(conflict)flags.push("The focus overlaps an exempt area. Check the request with the registrar before seeking further evidence.");
 if(conditional)flags.push("Check the approved alternative or adjustment before asking for more examples.");
 if(a.attachments)flags.push("Inspect the attached files. Their contents have not been assessed.");
 if(a.samples.some(x=>!!x.issue))flags.push("Inspect the excluded samples before interpreting the count.");
 if(a.eligible.some(x=>x.match.brief))flags.push("A short observation may need context. Check the statement and replies.");
 if(!a.focused.length&&a.eligible.length)flags.push("No clear focus terms found. Check the sample wording and family explanation.");
 const blocked=conflict||conditional||a.attachments>0||!!(context.profile&&!context.projection);
 if(!blocked&&a.remaining){
  const range=a.check?.start?" between "+a.check.start+" and "+a.check.end:"";
  questions.push("Could you point me to "+a.remaining+" more dated "+(a.remaining===1?"example":"examples")+" of "+a.focus+range+" and explain what the learner did?");
 }
 if(!blocked&&a.check?.parent&&!a.parent)questions.push("What changes have you noticed in the learner’s approach, and what support helped? Please include your parent reflection.");
 if(!blocked&&a.check?.student&&!a.student)questions.push("Could you include a learner reflection on what felt easier or harder and how they approached it?");
 if(!blocked&&!questions.length&&a.eligible.length){
  const x=a.focused[0]??a.eligible[0];
  questions.push("Looking at the example dated "+x.sample.observed_on+", what could the learner do independently and where did they need support?");
 }
 return {groups,flags,questions:questions.filter(q=>!a.questions.includes(q)),blocked};
}

export function compare(now:Analysis,previous:Analysis){
 const sameFocus=now.focus.trim().toLowerCase()===previous.focus.trim().toLowerCase();
 const shared=now.areas.filter(x=>previous.areas.includes(x));
 const added=now.areas.filter(x=>!previous.areas.includes(x));
 const latest=(a:Analysis)=>[...(a.focused.length?a.focused:a.eligible)].sort((x,y)=>y.sample.observed_on.localeCompare(x.sample.observed_on))[0];
 return {sameFocus,shared,added,before:latest(previous),after:latest(now)};
}
