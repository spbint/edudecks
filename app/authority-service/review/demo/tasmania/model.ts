// Calendar dates only. UTC arithmetic avoids changing a local date at DST boundaries.
export const profiles={
 TAS:{name:"Tasmania",adviser:"Tasmanian Home Education Advisory Council",openWeeks:15,closeWeeks:12,pathwaysAge:13,
  act:"https://www.legislation.tas.gov.au/view/whole/html/inforce/current/act-2016-051",
  standards:"https://www.legislation.tas.gov.au/view/whole/html/inforce/current/sr-2017-042"}
};
export function renewal(expiry:string,lodged:string,profile=profiles.TAS){
 const offset=(weeks:number)=>new Date(Date.parse(expiry)-weeks*604800000).toISOString().slice(0,10);
 const opens=offset(profile.openWeeks),closes=offset(profile.closeWeeks);
 return {opens,closes,status:lodged<opens?"early":lodged>closes?"late":"in window"};
}
export const tas=profiles.TAS;
export const samples=[
 {id:"TAS-01",child:"Ari Wells",age:10,parents:"Lee Wells and Jo Wells",lodged:"2027-01-11",expiry:"",period:"1 Feb 2027 to 31 Jan 2028",visit:"Both educators demonstrated the weekly fieldwork routine. Lee leads measurement and Jo supervises journal writing."},
 {id:"TAS-02",child:"Sam Reed",age:14,parents:"Kim Reed",lodged:"2027-02-01",expiry:"2027-05-04",period:"5 May 2027 to 4 May 2028",visit:"Kim demonstrated how the transport project builds on Sam’s prior-year timetable journal and weekly cost comparisons."},
 {id:"TAS-03",child:"Nia Brooks",age:12,parents:"Kai Brooks",lodged:"2027-03-10",expiry:"2027-05-04",period:"5 May 2027 to 4 May 2028",visit:"Kai showed the cooking project and last year’s fraction chart. A delayed relocation interrupted preparation of the renewal."}
];
export type Sample=typeof samples[number];
const observations=[
 ["Individual needs","Short investigations alternate with oral or written reflections."],
 ["Educator preparation","The educator showed a reading list and explained how each activity builds on prior work."],
 ["Teaching methods","The educator models a task before guided practice and independent application."],
 ["Health and safety","Each practical task begins with a risk check and a wellbeing conversation."],
 ["Relationships","A weekly community group provides shared projects and peer feedback."],
 ["Literacy","The learner reads instructions and explains findings in a journal and discussion."],
 ["Numeracy","The learner measures quantities, compares values and checks estimates."],
 ["Breadth","The plan combines language, mathematics, science, arts and community studies."],
 ["Future pathways","The learner will interview a transport planner and compare training options."],
 ["Evaluation","Dated samples and monthly reflections will track progress against agreed goals."]
];
export function standards(c:Sample){
 return observations.map(([label,text],i)=>({clause:i+2,label,text})).filter(s=>s.clause!==10||c.age>=tas.pathwaysAge);
}
export type Entry={action:string;role:string;title:string;body:string;version:number};
type Option=Omit<Entry,"version">;
const condition="Provide a dated sample and reflection at the first review.";
const right="A person aggrieved by this decision may seek review by the Tasmanian Civil and Administrative Tribunal under section 79. Confirm current filing instructions and time limits before issue.";
export function state(c:Sample,log:Entry[]){
 const window=c.expiry?renewal(c.expiry,c.lodged):null;
 const version=1+log.filter(e=>e.action==="amend").length;
 const has=(a:string)=>log.some(e=>e.action===a);
 const current=(a:string)=>log.some(e=>e.version===version&&e.action===a);
 const final=log.find(e=>["approve","conditional","refuse"].includes(e.action));
 const provisional=has("provisional")&&!has("revoke")&&!has("notice");
 const actions:Option[]=[];
 function add(action:string,role:string,title:string,body:string){actions.push({action,role,title,body})}
 const reg="Registrar",off="Registration officer",council="THEAC";
 const address="To "+c.parents+" · "+c.child+" · "+c.period+". ";
 const gap=current("gap");
 const report=current("report")||gap;
 const advice=current("advice");
 const registered=has("register");
 const complete=has("notice")&&(registered||final?.action==="refuse");
 let stage="";
 if(!has("intake")){
  stage="Application checks";
  if(window?.status!=="early"&&(window?.status!=="late"||has("acceptLate")))
   add("intake",off,"Confirm application checks","Approved form, proposed one-year program, educator details and responsibilities checked. No part-time school attendance."+ (c.expiry?" Previous activity and learning summary included.":" No approved program in the prior 12 months."));
  if(window?.status==="late"&&!has("acceptLate"))add("acceptLate",reg,"Accept late lodgement","Section 67(3) discretion exercised after considering the relocation delay. Acceptance allows assessment only.");
 }else if(!has("direct")&&!has("provisional")){
  stage="Provisional pathway";
  add("direct",reg,"Continue without provisional approval","Proceed to full assessment. No inference about the final outcome.");
  if(!has("preAdvice"))add("preAdvice",council,"Record preliminary advice","Advice sought and received. The proposed methods appear suitable. Check dated samples at the first review.");
  else add("provisional",reg,"Grant provisional approval with a condition",address+"This program has provisional approval only. Condition: "+condition+" The registrar considered THEAC advice and assessed the proposal as likely to meet the standards. This approval ends on written final notice unless revoked earlier.");
 }else if(!report){
  stage="Section 68 assessment";
  const summary=c.visit+" Other information: the educator confirmed the proposed resources are available. ";
  add("report",off,"Recommend approval",summary+"All applicable findings supported. Recommend approval as submitted without additional conditions.");
  if(version===1)add("gap",off,"Recommend amendment",summary+"The evaluation method is missing. Recommend approval only after a revised plan identifies how progress will be assessed. No extra conditions recommended.");
 }else if(!current("copies")){
  stage="Report distribution";add("copies",off,"Record both report copies","Copies for the Registrar and THEAC recorded in the simulation. No external delivery.");
 }else if(!advice){
  stage="Final advice";add("advice",council,"Record advice on this version",gap?"Request a clear evaluation method before approval.":"The program addresses the standards. If a condition is considered, a dated sample at the first review would be appropriate.");
 }else if(current("request")&&!current("amend")){
  stage="Family response";add("amend","Family","Submit revised program","Added dated samples and monthly reflections against learning goals. Reassess the revised version.");
 }else if(!final){
  stage="Section 69 determination";
  const basis="The registrar considered the current program against the standards, the officer report and THEAC advice independently of any provisional outcome. ";
  if(gap){
   add("request",reg,"Request an amendment in writing",address+"Please specify how progress will be evaluated. The submitted plan lacks a method for tracking progress under Schedule 1 clause 11.");
   add("refuse",reg,"Record refusal with reasons",basis+"The program does not meet the evaluation standard because it gives no method for assessing progress.");
  }else{
   add("approve",reg,"Approve program",basis+"The program meets the applicable standards. No additional conditions.");
   add("conditional",reg,"Approve with a condition",basis+"The program meets the standards. Advice on the condition was sought and considered. Condition: "+condition);
  }
 }else if(!has("notice")){
  stage="Written notice";
  const refusal=final.action==="refuse";
  add("notice",reg,"Record simulated written notice",address+(refusal?"Approval refused. ":"Program approved. Home educators: "+c.parents+". ")+final.body+(refusal||final.action==="conditional"?" "+right:"")+" Any provisional approval has now ended.");
 }else if(!complete){
  stage="Register entry";add("register",reg,"Record simulated register entry","Approval entered in the fictional register for "+c.period+".");
 }else stage=registered?"Approval recorded":"Refusal notified";
 if(provisional)add("revoke",reg,"Revoke provisional approval in writing",address+"The provisional approval is revoked. Final determination remains independent.");
 return {stage,window,version,actions,provisional,report,advice,registered,complete,final,notice:has("notice"),gap};
}
export function apply(c:Sample,log:Entry[],action:string){
 const s=state(c,log),chosen=s.actions.find(a=>a.action===action);
 if(!chosen)throw Error("Action unavailable at this stage");
 return [...log,{...chosen,version:s.version}];
}
export function findings(c:Sample,gap:boolean){
 return standards(c).map(s=>s.clause+". "+s.label+" — "+(gap&&s.clause===11?"Missing method for evaluating progress.":s.text)).join("\n");
}
export function caseFile(c:Sample,log:Entry[]){
 return ["FICTIONAL TASMANIA PILOT • UNSENT • NO LEGAL EFFECT",c.id+" / "+c.child+" / "+c.parents,c.period,
 "Stage: "+state(c,log).stage,"Review notice wording, dates, delegations and appeal instructions before any operational use.",
 ...log.map((e,i)=>[String(i+1)+". "+e.role+" · Program v"+e.version+" · "+e.title,e.body,
 ["gap","report"].includes(e.action)?findings(c,e.action==="gap"):""].filter(Boolean).join("\n"))].join("\n\n");
}
export function reportRows(logs:Entry[][]){
 return samples.map((c,i)=>{
  const s=state(c,logs[i]);
  return [c.id,s.window?.status??"new",s.stage,"v"+s.version,s.provisional?"active":"inactive",
   s.report?"recorded":"pending",s.advice?"recorded":"pending",s.final?.action??"pending",
   s.notice?"simulated":"pending",s.registered?"simulated":s.final?.action==="refuse"?"n/a":"pending"];
 });
}
export const headings=["Fictional ID","Timing","Stage","Program","Provisional","Officer report","Final advice","Decision","Written notice","Register"];
