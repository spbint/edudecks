type State="new"|"invite"|"waiting"|"ready"|"asked"|"done"|"closed";
type FileSummary={
 phase?:"open"|"suspended"|"closed";check_due?:string|null;escalated?:boolean;
 id:string;name:string;authority:string;invited:boolean;version:number;
 pending:"apply"|"renew"|null;outcome:"approve"|"conditional"|null;
 expiry:string|null;intervention:"intervene"|"respond"|null;deadline:string|null;
};
export type Destination="mapping"|"registrations"|"messages"|"pathways"|"queue";
type Guide=null;
export type FamilyCase={file:FileSummary;evidence:{state:State;focus?:string;due?:string};
 replies:string[];unacknowledged:number;guide:Guide|null};
export type FamilyData={today:string;checked:string;role:"guardian";items:FamilyCase[]};
export type Task={label:string;to:Destination;date?:string|null;rank:number};
export function tasks(item:FamilyCase,today:string){
 const {file:f,evidence:e}=item;
 const rows:Task[]=[];
 function add(label:string,to:Destination,date?:string|null){
  rows.push({label,to,date,rank:date&&date<today?0:date===today?1:date?2:3});
 }
 if(f.phase==="open"){
  if(!f.version)add("Apply for registration","registrations");
  if(f.intervention==="intervene")add("Respond to the authority","registrations",f.deadline);
  if(f.outcome&&!f.pending&&f.expiry&&Date.parse(f.expiry)-Date.parse(today)<=30*86400000)
   add("Review renewal options","registrations",f.expiry);
 }
 if(e.state==="waiting")add("Submit evidence","queue",e.due);
 if(e.state==="asked")add("Answer the evidence follow-up","queue");
 for(const date of item.replies)add("Reply to the officer","messages",date);
 if(item.unacknowledged)add("Acknowledge messages ("+item.unacknowledged+")","messages");
 return rows.sort((a,b)=>a.rank-b.rank||(a.date??"").localeCompare(b.date??""));
}
export function ordered(data:FamilyData){
 return data.items.map(item=>({item,actions:tasks(item,data.today)})).sort((a,b)=>
  (a.actions[0]?.rank??4)-(b.actions[0]?.rank??4)||
  (a.actions[0]?.date??"").localeCompare(b.actions[0]?.date??"")||
  a.item.file.name.localeCompare(b.item.file.name));
}
