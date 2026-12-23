import type {Entry as Message} from "./correspondence";
import type {Command} from "./registration";
import type {Entry as Visit} from "./visits";
import type {State} from "./review/queue";

type Activity={action:string;at:string;role:string};
type Review=Activity & {version:number;data:{
 focus?:string;prompt?:string;due?:string;statement?:string;text?:string;finding?:string;reason?:string;
 samples?:{title:string;body:string;observed_on:string}[];
}};
type Registration={action:Command;seq:number;occurred:string;capacity:string;message:string;
 framework?:number;conditions?:string;deadline?:string;valid_until?:string};
export type CaseRecord={
 id:string;name:string;contact:string;authority:string;opened:string;accepted:string|null;inviteExpiry:string|null;
 assignment:number;asOf:string;today:string;enrolment:Activity[];state?:State;
 registration?:Registration[];messages?:Message[];reviews?:Review[];visits?:Visit[];
 plans?:{focus:string;opens:string;due:string;assigned:boolean}[];
 seals?:Record<number,string>;sources?:Record<number,{files:number;method:string}>;
};
const stages:Record<State,string>={new:"No request yet",invite:"Invitation pending",waiting:"Awaiting evidence",
 ready:"Ready to review",asked:"Awaiting clarification",done:"Reviewed",closed:"Closed"};
const enrolment:Record<string,string>={opened:"Invitation issued",reissued:"Invitation replaced",claimed:"Invitation accepted",reassigned:"Officer changed",closed:"Enrolment closed"};
const reviews:Record<string,string>={request:"Evidence requested",submit:"Evidence submitted",question:"Question sent",reply:"Reply received",record:"Review outcome recorded"};
const registration:Record<Command,string>={
 verify:"Conditions verified",suspend:"Registration suspended",resume:"Registration resumed",close:"Registration closed",reopen:"Registration reopened",
 apply:"Application submitted",renew:"Renewal requested",approve:"Registration approved",
 conditional:"Conditional approval",intervene:"Action requested",respond:"Family responded",resolve:"Intervention resolved"};
const visits:Record<Visit["action"],string>={schedule:"Visit booked",move:"Visit rescheduled",cancel:"Appointment cancelled",record:"Visit recorded",follow:"Follow-up scheduled",resolve:"Action plan resolved"};
export type Item={area:string;label:string;at:string;by:string;lines?:string[];review?:number;message?:Message};
export function timeline(r:CaseRecord):Item[]{
 const rows:Item[]=r.enrolment.map(e=>({area:"Enrolment",label:enrolment[e.action]??"Enrolment updated",at:e.at,by:e.role}));
 for(const e of r.registration??[])rows.push({area:"Registration",label:registration[e.action],by:e.capacity,at:e.occurred,
  lines:[e.message,e.conditions?"Conditions · "+e.conditions:"",e.valid_until?"Valid until "+e.valid_until:"",
   e.deadline?(e.action==="conditional"?"Condition check due ":"Action due ")+e.deadline:"",e.framework?"Framework v"+e.framework:""]});
 for(const e of r.reviews??[]){
  const d=e.data;
  const origin=r.sources?.[e.version];
  rows.push({area:"Evidence",label:reviews[e.action]??"Review updated",at:e.at,by:e.role,review:e.version,
   lines:[d.focus??"",d.prompt??"",d.due?"Due "+d.due:"",d.statement??"",d.text??"",
    d.finding==="sufficient"?"Evidence sufficient":d.finding==="visit"?"Discuss at next visit":"",d.reason??"",
    origin?"Evidence source · "+origin.method+" · Files "+origin.files:"",
    ...(d.samples??[]).map(x=>x.title+" · "+x.observed_on+"\n"+x.body),
    r.seals?.[e.version]?"SHA-256 · "+r.seals[e.version]:"Earlier revision without a fingerprint"]});
 }
 for(const e of r.visits??[]){
  const d=e.details;
  rows.push({area:"Visits",label:visits[e.action],at:e.occurred,by:e.actor_name,lines:[
   "Appointment · "+displayTime(e.starts),"Officer · "+e.officer_name,d.note??"",
   ...e.checklist.map((q,i)=>q+(d.answers?" · "+d.answers[i]:"")),
   d.observations?"Observations · "+d.observations:"",d.evidence?"Evidence · "+d.evidence:"",
   d.plan?"Action · "+d.plan+" · Due "+d.due:""]});
 }
 const messages=new Map((r.messages??[]).map(m=>[m.id,m]));
 for(const m of messages.values()){
  const ref=m.target?messages.get(m.target):null;
  rows.push({area:m.operation==="note"?"Private notes":"Messages",at:m.occurred,by:m.capacity,
   label:m.operation==="note"?"Private officer note":m.operation==="ack"?"Receipt acknowledged":m.target?"Message reply":"Message delivered",
   lines:[ref?"Regarding "+displayTime(ref.occurred)+" · "+ref.body:"",m.body??"",m.due?"Reply requested by "+m.due:""],message:m});
 }
 return rows.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}
export const displayTime=(at:string)=>new Date(at).toLocaleString("en-AU",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})+" UTC";
export function overview(r:CaseRecord){
 const reg=r.registration??[];
 const decision=reg.find(e=>e.action==="approve"||e.action==="conditional");
 const pending=reg.find(e=>["approve","conditional","apply","renew"].includes(e.action))?.action;
 const intervention=reg.find(e=>["intervene","respond","resolve"].includes(e.action));
 const work:{label:string;date:string;late:boolean}[]=[];
 function add(label:string,date="",late=!!date&&date<r.today){work.push({label,date,late})}
 const expiry=decision?.valid_until;
 let registrationState=!r.accepted?"Awaiting guardian":!decision?"Not applied":expiry&&expiry<r.today?"Expired":
  decision.action==="conditional"?"Conditional":"Approved";
 if(!r.accepted&&r.inviteExpiry)add("Invitation expiry",r.inviteExpiry.slice(0,10),Date.parse(r.inviteExpiry)<Date.parse(r.asOf));
 const last=reg.find(e=>["suspend","resume","close","reopen"].includes(e.action))?.action;
 const check=reg.find(e=>["verify","conditional","approve"].includes(e.action));
 if(last==="suspend"||last==="close"){
  registrationState=last==="suspend"?"Registration suspended":"Registration closed";
 }else{
  if(check?.action==="conditional")add("Registrar condition check",check.deadline??check.valid_until);
  if(pending==="apply"){registrationState="Application pending";add("Registrar decision pending")}
  if(pending==="renew"){registrationState+=" · Renewal pending";add("Registrar renewal decision pending")}
  if(expiry)add("Registration expiry",expiry);
  if(intervention?.action==="intervene")add("Guardian response to intervention",intervention.deadline);
  if(intervention?.action==="respond")add("Officer to review intervention response");
 }
 const recent=r.reviews?.at(-1);
 if(r.state==="waiting")add("Guardian to submit evidence",recent?.data.due);
 if(r.state==="ready")add("Officer to review evidence");
 if(r.state==="asked")add("Guardian to answer review question");
 for(const plan of r.plans??[])add(plan.assigned?"Planned evidence request opens":"Check assignment of planned request",plan.opens);
 const visit=r.visits?.[0];
 if(visit&&["schedule","move","follow"].includes(visit.action)){
  const started=Date.parse(visit.starts)<=Date.parse(r.asOf);
  add(started?"Visit awaiting record":"Scheduled visit",new Date(visit.starts).toISOString().slice(0,10),false);
 }
 if(visit?.details.plan)add("Visit action plan",visit.details.due);
 const replies=new Set(r.messages?.filter(m=>m.operation==="send").map(m=>m.target));
 const receipts=new Set(r.messages?.filter(m=>m.operation==="ack").map(m=>m.target));
 for(const m of r.messages??[]){
  if(m.operation!=="send")continue;
  if(m.due&&!replies.has(m.id))add("Guardian reply requested",m.due);
  if(m.capacity==="guardian"&&!receipts.has(m.id))add("Officer to acknowledge guardian message");
 }
 work.sort((a,b)=>Number(b.late)-Number(a.late)||(a.date||"9999").localeCompare(b.date||"9999"));
 return {registrationState,decision,work,stage:r.accepted?stages[r.state??"new"]:"Invitation pending",
  samples:(r.reviews??[]).reduce((n,x)=>n+(x.data.samples?.length??0),0)};
}

// Only fixed event labels and dates are exported, never free-text event details or staff identities.
export function summary(r:CaseRecord){
 const o=overview(r);
 return ["MyLearna Governance · Learner case summary","Confidential · Fictional pilot · No statutory effect",
  r.name+" · "+r.authority,"Case "+r.id,"Prepared "+displayTime(r.asOf),
  "Enrolment · "+(r.accepted?"Accepted "+displayTime(r.accepted):"Invitation pending"),
  "Registration · "+o.registrationState,"Evidence · "+o.stage+" · Shared samples "+o.samples,
  "","Obligations and key dates",...(o.work.length?o.work.map(w=>(w.late?"Overdue · ":"")+w.label+(w.date?" · "+w.date+" UTC":"")):["None recorded"]),
  "","Case milestones · newest first",...timeline(r).filter(x=>x.area!=="Private notes").map(x=>displayTime(x.at)+" · "+x.area+" · "+x.label),
  "","Contact details, notes, message contents, conditions and evidence are omitted. Check the current case before acting."].join("\n");
}
