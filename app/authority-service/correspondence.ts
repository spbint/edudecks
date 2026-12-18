export type Role="officer"|"guardian";
export type Entry={
 id:string;operation:"send"|"note"|"ack";body:string|null;target:string|null;capacity:Role;
 occurred:string;due:string|null;kind:"png"|"pdf"|null;digest:string|null;actor?:string;assignment?:number;
};
export type Thread={today:string;role:Role;assignment:number;history:Entry[]};
export type CaseRow={id:string;name:string;authority:string;latest:string|null;nextDue:string|null;unacknowledged:number;waiting:number};
export const templates=[
 ["Evidence request","Please provide the following evidence for the current review.\n\n"],
 ["Visit arrangements","Please confirm whether the proposed home visit time suits your family.\n\n"],
 ["Corrective action follow-up","Please reply with an update on the following agreed action and attach any supporting evidence.\n\n"],
 ["Receipt of correspondence","Thank you for your correspondence. We have received the material listed below. This confirms receipt only and does not determine registration.\n\n"]
];
export function dueText(date:string,today:string){
 return (date<today?"Overdue since ":date===today?"Due today · ":"Reply due ")+date+" UTC";
}
export function indexThread(history:Entry[]){
 const sent=new Map<string,Entry>(),acks=new Map<string,Entry>(),answered=new Set<string>();
 for(const e of history){
  if(e.operation==="send"){sent.set(e.id,e);if(e.target)answered.add(e.target)}
  if(e.operation==="ack"&&e.target)acks.set(e.target,e);
 }
 return {sent,acks,answered};
}
export async function verifiedBytes(content:string,digest:string){
 const bytes=Uint8Array.from(atob(content),c=>c.charCodeAt(0));
 const hash=await crypto.subtle.digest("SHA-256",bytes);
 if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("")!==digest)throw Error();
 return bytes;
}
