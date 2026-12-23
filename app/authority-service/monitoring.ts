export const indicators={
 expiry:"Registration expiry",renewal:"Expiry while renewal is pending",application:"Application review target",
 condition:"Registration condition check",intervention:"Intervention response",response:"Review of family response",
 evidence:"Requested evidence",assessment:"Officer assessment target",clarify:"Officer clarification check",
 visit:"Visit action plan",message:"Message reply",reassessment:"Arrangement reassessment",
 late_cycles:"Evidence deadlines passed before submission",interventions:"Formal interventions opened",
 suspended:"Registration suspended",plan:"Internal follow-up"
};
export const stages={none:"No support plan",watch:"Watching",support:"Support planned",refer:"With registrar",resolve:"Plan closed"};
export const actions={watch:"Monitor",support:"Plan support",refer:"Refer to registrar",resolve:"Close support plan"};
export const bands=["No flags","Upcoming","Check now","Priority review"];
export type Step=keyof typeof actions;
export type Signal={kind:keyof typeof indicators;due:string|null;owner:"registrar"|"officer"|"family";count:number;priority:number;days:number|null};
export type Item={id:string;name:string;officer:string;mine:boolean;phase:string;stage:keyof typeof stages;signals:Signal[];priority:number;next:string|null};
export type Policy={warning:number;window:number;occurrences:number;capacity:number;lead:number;days:number;grace:number};
export type Board={today:string;zone:string|null;localDay:string|null;policy:Policy;version:number;cases:Item[];
 registrar:boolean;team:{id:string;name:string;eligible:boolean}[];token:unknown;actions:Step[];
 history:{seq:number;stage:Step;reason:string;date:string|null;at:string;role:string;actor:string|null;signals:Signal[]}[]};
export const options=[
 ["warning","Advance warning (days)",1,90],["occurrences","Occurrences for a repeat flag",2,12],
 ["window","Lookback period (days)",30,730],["capacity","Caseload warning (active cases)",1,1000]
] as const;
export function isOpen(x:Item){return x.stage!=="none"&&x.stage!=="resolve"}
export function workloads(board:Board){
 const team=new Map(board.team.map(s=>[s.id,{...s,count:0,priority:0,plans:0}]));
 for(const x of board.cases){
  const officer=team.get(x.officer)??{id:x.officer,name:"Check assignment",eligible:false,count:0,priority:0,plans:0};
  officer.count++;if(x.priority===3)officer.priority++;if(isOpen(x))officer.plans++;
  team.set(x.officer,officer);
 }
 return [...team.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
}
export function visible(items:Item[],filter:string,owner:string,term:string){
 const q=term.toLowerCase().trim();
 return items.filter(x=>(!owner||x.officer===owner)&&
  [x.name,x.id.slice(0,8),...x.signals.map(s=>indicators[s.kind])].some(v=>v.toLowerCase().includes(q))&&
  (filter==="all"||filter==="plans"&&isOpen(x)||filter==="mine"&&x.mine||
   filter==="referred"&&x.stage==="refer"||filter==="repeat"&&x.signals.some(s=>["late_cycles","interventions"].includes(s.kind))||
   filter==="staff"&&x.signals.some(s=>s.owner!=="family")||filter==="family"&&x.signals.some(s=>s.owner==="family")||
   filter===String(x.priority)))
  .sort((a,b)=>b.priority-a.priority||(a.signals[0]?.days??0)-(b.signals[0]?.days??0)||a.name.localeCompare(b.name));
}
export function explain(s:Signal,board:Board){
 const label=indicators[s.kind];
 if(s.kind==="late_cycles"||s.kind==="interventions")return label+" · "+s.count+" in "+board.policy.window+" days";
 const count=s.count>1?" · "+s.count+" items, earliest":"";
 if(!s.due||s.days===null)return label;
 const clock=s.kind==="reassessment"?board.zone:"UTC";
 const when=s.days===0?"today":Math.abs(s.days)+" day"+(Math.abs(s.days)===1?"":"s")+(s.days<0?" past":" ahead");
 return label+count+" · "+s.due+" "+clock+" · "+when;
}
export function nextCheck(row:Item){
 if(row.stage==="refer")return "Registrar review requested. Check the referral and record a support decision before changing the plan.";
 if(row.phase==="closed")return "Review the existing plan for closure. Registration is closed.";
 if(row.phase==="suspended")return "Check the registration history and conditions for resuming before planning contact.";
 const first=row.signals[0]?.kind;
 if(!first)return "No action suggested. A staff member can still record a concern and set a review date.";
 switch(first){
  case "assessment":case "clarify":return "Check the most recent evidence and replies. The date is a staff review target.";
  case "plan":return "Check the agreed support step and record progress, a revised date or reasons for closure.";
  case "reassessment":return "Review the arrangement with the registrar. A review date alone does not end an adjustment.";
  case "interventions":case "late_cycles":return "Check prior communication, barriers and support already offered. A repeat pattern alone does not establish non-compliance.";
  case "response":return "Review the family’s response before considering any further request.";
  case "expiry":case "renewal":case "condition":case "application":return "Check the latest registration decision, any pending application and outstanding conditions.";
  case "visit":return "Review the agreed visit action and check whether follow-up has already occurred.";
  default:return "Check for a recent response and any agreed alternative before contacting the family.";
 }
}
