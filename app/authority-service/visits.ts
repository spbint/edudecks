export const titles={schedule:"Schedule visit",move:"Reschedule",cancel:"Cancel appointment",
 record:"Record visit",follow:"Schedule follow-up",resolve:"Resolve action plan"};
export type Command=keyof typeof titles;
export type Entry={
 revision:number;series:number;action:Command;actor_name:string;officer_name:string;
 starts:string;occurred:string;checklist:string[];
 details:{note?:string;observations?:string;evidence?:string;answers?:string[];plan?:string;due?:string};
};
export type VisitCase={id:string;name:string;assignment:number;assigned:boolean;owner:string|null;history:Entry[]};
export function booked(event?:Entry){
 return !!event&&["schedule","move","follow"].includes(event.action);
}
export function options(file:VisitCase,now:number):Command[]{
 const current=file.history[0];
 if(!file.owner)return [];
 if(booked(current)){
  const commands:Command[]=["move","cancel"];
  if(file.assigned&&Date.parse(current.starts)<=now)commands.unshift("record");
  return commands;
 }
 if(current?.details.plan)return file.assigned?["follow","resolve"]:["follow"];
 return ["schedule"];
}
export function localDay(stamp:string){
 const d=new Date(stamp);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
export function agenda(cases:VisitCase[],month:string){
 return cases.filter(f=>booked(f.history[0])&&localDay(f.history[0].starts).startsWith(month))
  .sort((a,b)=>Date.parse(a.history[0].starts)-Date.parse(b.history[0].starts));
}
