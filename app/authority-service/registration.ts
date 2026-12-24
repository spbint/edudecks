export type Role="guardian"|"officer"|"registrar";
export type FileSummary={
 phase?:"open"|"closed"|"suspended";check_due?:string|null;
 id:string;name:string;authority:string;invited:boolean;version:number;
 pending:"apply"|"renew"|null;outcome:"approve"|"conditional"|null;
 expiry:string|null;intervention:"intervene"|"respond"|null;deadline:string|null;
};
export const verbs={
 verify:"Verify conditions",apply:"Apply for registration",renew:"Apply for renewal",approve:"Approve",
 conditional:"Approve with conditions",intervene:"Request action",respond:"Respond",resolve:"Resolve intervention"
};
export type Command=keyof typeof verbs;
export const eventNames:Record<Command,string>={
 verify:"Conditions verified",apply:"Application submitted",renew:"Renewal requested",approve:"Registration approved",
 conditional:"Registration approved with conditions",intervene:"Action requested",respond:"Family responded",resolve:"Intervention resolved"
};
export function actions(f:FileSummary,role:Role){
 const options:Command[]=[];
 if(f.invited || (f.phase && f.phase!=="open"))return options;
 if(role==="guardian"){
   if(!f.version)options.push("apply");
   if(f.outcome&&!f.pending)options.push("renew");
   if(f.intervention==="intervene")options.push("respond");
 }else{
   if(f.version)options.push(f.intervention?"resolve":"intervene");
   if(role==="registrar"&&!f.intervention){
     if(f.check_due)options.push("verify");
     else if(f.pending && (f.outcome!=="conditional" || f.check_due===null))options.push("approve","conditional");
   }
 }
 return options;
}
export function status(f:FileSummary,today:string){
 if(f.invited)return "Awaiting guardian";
 const active=f.expiry&&f.expiry<today?"Expired":f.outcome==="conditional"?"Conditional":"Approved";
 return f.pending==="renew"?active+" · Renewal pending":f.pending==="apply"?"Application pending":f.outcome?active:"Not applied";
}
export function reminders(f:FileSummary,today:string){
 const notes:string[]=[];
 if(f.intervention==="respond")notes.push("Response to review");
 else if(f.deadline&&f.intervention)notes.push(f.deadline<today?"Action overdue":f.deadline===today?"Action due today":"Action requested");
 if(f.check_due)notes.push("Condition check due "+dateLabel(f.check_due));
 if(f.expiry){
  const days=(Date.parse(f.expiry)-Date.parse(today))/86400000;
  if(days<0)notes.push("Registration expired");
  else if(days<=30)notes.push(days===0?"Expires today":"Expires in "+days+(days===1?" day":" days"));
 }
 return notes;
}
export function dateLabel(d:string){
 return new Date(d).toLocaleDateString("en-AU",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
}
