export const kinds:Record<string,string>={
 alternative:"Alternative evidence", adjustment:"Disability or learning support adjustment",
 exceptional:"Exceptional circumstances", area:"Learning area exemption"
};
export const methods:Record<string,string[]>={
 alternative:["oral","annotated","demonstration"],adjustment:["accessible","assisted","breaks"],exceptional:["meeting","staged"]
};
const labels:Record<string,string>={
 oral:"Oral explanation",annotated:"Annotated work samples",demonstration:"Practical demonstration",
 accessible:"Accessible format",assisted:"Assistive technology",breaks:"Rest breaks",
 meeting:"Individual meeting",staged:"Evidence in stages"
};
export const commands:Record<string,string>={
 request:"Submit request",withdraw:"Withdraw request",delegate:"Delegate decision",recall:"Recall delegation",
 approve:"Approve",decline:"Decline",renew:"Reassess and renew",end:"End arrangement",
 appeal:"Ask for reconsideration",uphold:"Uphold original decision",overturn:"Overturn and approve"
};
export type Details={kind?:string;area?:string;method?:string;duration?:string;expires?:string;from?:string;review?:string;until?:string};
export type EventRow={seq:number;action:string;role:string;reason:string;at:string;details:Details;kind?:"png"|"pdf";digest?:string;actor?:string;delegate?:string};
export type Learner={name:string;authority:string;id:string;profile:string|null;waiting:number;due:number};
export type RecordView={id:string;profile:string;today:string;zone:string;role:string;token:unknown;phase:string;areas:string[]|null;
 items:{id:number;state:string;delegated:boolean;history:EventRow[];actions:string[]}[];
 projection:{arrangements:Details[];coverage:{area:string;status:string}[]}};
export function description(d:Details){
 return d.area??labels[d.method??""]??"Individual arrangement";
}
export const setsPeriod=(op:string)=>["approve","renew","overturn"].includes(op);
export function nextDay(today:string){
 const date=new Date(today+"T00:00:00Z");
 date.setUTCDate(date.getUTCDate()+1);
 return date.toISOString().slice(0,10);
}
export function submission(form:FormData,op:string,token:unknown,id?:number){
 const field=(key:string)=>String(form.get(key)??"").trim();
 const data:Record<string,unknown>={token,reason:field("reason")};
 if(op==="request"){
  data.kind=field("kind");data.duration=field("duration");
  if(data.kind==="area")data.area=field("area");
  else data.method=field("method");
 }else data.request=id;
 if(op==="delegate")data.days=Number(field("days"));
 if(setsPeriod(op)){
  data.review=field("review");
  if(form.has("ongoing"))data.ongoing=true;
  else data.until=field("until");
 }
 return data;
}
