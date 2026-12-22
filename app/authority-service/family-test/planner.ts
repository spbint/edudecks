import {ordered,type FamilyData,type Task} from "./family";

export type AgendaRow=Task & {id:string;name:string;authority:string;expiry:boolean};
export function agenda(data:FamilyData):AgendaRow[]{
 if(data.role!=="guardian")return [];
 return ordered(data).flatMap(({item,actions})=>actions.map(task=>({
  ...task,id:item.file.id,name:item.file.name,authority:item.file.authority,
  expiry:task.to==="registrations"&&task.label==="Review renewal options"
 }))).sort((a,b)=>a.rank-b.rank||(a.date??"").localeCompare(b.date??"")||a.name.localeCompare(b.name));
}
export function shift(day:string,n:number){
 const d=new Date(day+"T00:00:00Z");
 d.setUTCDate(d.getUTCDate()+n);
 return d.toISOString().slice(0,10);
}
export function calendar(rows:AgendaRow[],now:Date){
 const stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d+Z/,"Z");
 const entries=rows.flatMap(row=>{
  if(!row.date||!/^\d{4}-\d\d-\d\d$/.test(row.date)||!Number.isFinite(Date.parse(row.date))||shift(row.date,0)!==row.date)return [];
  const title=row.expiry?"Registration expiry":row.to==="messages"?"Message reply":row.to==="queue"?"Evidence due":"Registration response";
  return ["BEGIN:VEVENT","UID:"+crypto.randomUUID()+"@mylearna.local","DTSTAMP:"+stamp,
   "DTSTART;VALUE=DATE:"+row.date.replace(/-/g,""),"DTEND;VALUE=DATE:"+shift(row.date,1).replace(/-/g,""),
   "SUMMARY:MyLearna - "+title,"CLASS:PRIVATE","TRANSP:TRANSPARENT","END:VEVENT"];
 });
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//MyLearna//Family Planner//EN",...entries,"END:VCALENDAR",""].join("\r\n");
}
