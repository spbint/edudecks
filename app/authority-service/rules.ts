export type Rule={
 id:string;label:string;basis:string;owner:string;module:string;
 mode:"safeguard"|"local"|"optional"|"required"|"prohibited";
 when?:Record<string,boolean|number>;window?:{anchor:string;start:number;end:number};
 handling?:string;choices?:string[];
};
export type Profile={
 profile:string;revision:number;zone:string;today:string;valid_from:string;valid_until:string|null;
 jurisdiction:string;pathway:string;rules:Rule[];
};
export type Preview={
 profile:string;revision:number;day:string;zone:string;source:string;url:string|null;
 engine:number;review:boolean;preview:true;
 items:(Rule&{status:string;reason:string;missing:string[];opens:string|null;due:string|null})[];
};
export const factNames:Record<string,string>={
 continuing:"Continuing an existing program",selected:"Selected for review",
 approved_exemption:"Exemption already approved for this review",previous_school:"Previously enrolled",
 district_service:"Participating in a district service",grade:"Grade",age:"Age",
 expiry:"Current program expiry",registration:"Registration date",request:"Request date",term_end:"End of term"
};
export function fieldsFor(rules:Rule[]){
 const facts=new Set<string>(),dates=new Set<string>();
 for(const r of rules){
  for(const name of Object.keys(r.when??{}))facts.add(name);
  if(r.window)dates.add(r.window.anchor);
 }
 return {facts:[...facts],dates:[...dates],local:rules.filter(r=>r.mode==="local")};
}
export function scenario(rules:Rule[],form:FormData){
 const fields=fieldsFor(rules);
 const facts:Record<string,number|boolean>={},dates:Record<string,string>={},local:Record<string,boolean>={};
 for(const k of fields.facts){
  const value=form.get(k);
  if(typeof value!=="string"||!value)continue;
  if(k==="grade"||k==="age")facts[k]=Number(value);
  else if(value==="yes"||value==="no")facts[k]=value==="yes";
 }
 for(const k of fields.dates){
  const d=form.get(k);
  if(typeof d==="string"&&d)dates[k]=d;
 }
 for(const r of fields.local)local[r.id]=form.has("local."+r.id);
 return {facts,dates,local};
}
