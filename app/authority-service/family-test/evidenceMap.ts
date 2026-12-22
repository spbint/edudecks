// Local, explainable candidate ranking. A match is never an officer finding.
export const disciplines=[
 ["English","english|literacy|reading|read|writing|wrote|spelling|phonics|poetry|poem|story|comprehension|vocabulary|grammar","A reading response or a draft showing revisions"],
 ["Mathematics","mathematics|maths|math|numeracy|fractions?|decimals?|measured|measurement|place value|addition|subtraction|division|multiplication|algebra|geometry|calculated|graphs?|probability","A worked problem with the learner’s strategy"],
 ["Science","science|biology|chemistry|physics|experiment|hypothesis|ecosystems?|gravity|photosynthesis|germination|habitat|scientific","A prediction, observations and a conclusion"],
 ["Humanities and Social Sciences","humanities|history|geography|economics|civics|historical|maps?|timelines?|democracy|archaeology","A map or comparison of historical sources"],
 ["The Arts","arts?|drawing|painting|music|drama|dance|sculpture|painted|composed|theatre|photography","A creative work with an explanation of choices"],
 ["Languages","languages|french|spanish|german|italian|japanese|mandarin|indonesian|auslan|latin|bilingual|translation","A short exchange or translated passage"],
 ["Health and Physical Education","health|physical education|nutrition|fitness|athletics|swimming|gymnastics|wellbeing|coordination|team sports","An activity log with a skill goal and reflection"],
 ["Technologies","technologies|technology|coding|programming|robotics|engineering|prototype|algorithm|digital design|designed|debugged","A design, build and improvement sequence"]
] as const;
export type Sample={title:string;body:string;observed_on:string};
export type Source=Sample&{id:string;updated_at:string};
export type Period={start?:string;end?:string};
export type Topic={area:string;status:string};
export type Picked=Source&{areas:string[];purposes?:string[]};
const vocabulary=disciplines.map(([area,terms])=>({area,re:new RegExp("\\b(?:"+terms+")\\b","gi")}));
export function matches(text:string){
 return vocabulary.flatMap(({area,re})=>{
  const found=[...new Set(text.toLowerCase().match(re)??[])];
  return found.length?[{area,found}]:[];
 });
}
export function fingerprint(x:Sample){
 return [x.observed_on,x.body.trim().toLowerCase().replace(/\s+/g," ")].join("|");
}
export function periodIssue(x:Sample,today:string,period:Period){
 if(x.observed_on>today)return "Future observation";
 if((period.start&&x.observed_on<period.start)||(period.end&&x.observed_on>period.end))return "Outside the requested dates";
 if(/^(calendar · planned only|reviewed pdf)/i.test(x.body.trim()))return "Check this manually in the evidence record";
 return "";
}
export function exclude(x:Source,today:string,period:Period,prior:string[],sent:Sample[]){
 if(prior.includes(x.id)||sent.some(s=>fingerprint(s)===fingerprint(x)))return "Already submitted in this review";
 return periodIssue(x,today,period);
}
export function rank(x:Sample,focus:string,exempt:string[]){
 const text=x.title+" "+x.body;
 const hits=matches(text).filter(h=>!exempt.includes(h.area));
 const wanted=matches(focus).map(h=>h.area);
 const ignored=new Set(matches(focus).filter(h=>exempt.includes(h.area)).flatMap(h=>h.found.flatMap(term=>term.split(" "))));
 const words=new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]);
 const overlap=[...new Set(focus.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[])]
  .filter(w=>!ignored.has(w)&&w.length>=4&&!["with","this","from","work","your","learner","learning","evidence","show","sample","review","about","examples","progress"].includes(w)&&words.has(w));
 const related=hits.filter(h=>wanted.includes(h.area));
 const brief=x.body.trim().split(/\s+/).length<8;
 return {hits,overlap,related,brief,score:overlap.length*5+related.length*3+Math.min(hits.length,2)};
}
export function coverageByArea(areas:Topic[],chosen:Picked[],sent:Sample[],available:Sample[]){
 return areas.map(({area,status})=>{
  const has=(x:Sample)=>matches(x.title+" "+x.body).some(h=>h.area===area);
  const count=chosen.filter(p=>p.areas.includes(area)).length;
  const suggested=available.filter(has).length;
  const state=status==="outside"?"exempt":status!=="required"?"confirm":count?"selected":
   sent.some(has)?"submitted":suggested?"suggested":"missing";
  return {area,state,count,suggested,idea:disciplines.find(d=>d[0]===area)?.[2]};
 });
}
export function packet(chosen:Picked[],note:string,includeAreas:boolean,allowed:string[]=[],includePurposes=false){
 const purposes=includePurposes?chosen.map((x,i)=>{
  const selected=[...new Set(x.purposes?.filter(v=>allowed.includes(v))??[])];
  return selected.length?"Example "+(i+1)+" supports · "+selected.join(", "):"";
 }):[];
 return {
  sources:chosen.map(x=>({id:"e"+x.id,updatedAt:x.updated_at})),
  statement:[note.trim(),...purposes,...(includeAreas?chosen.map((x,i)=>x.areas.length?"Example "+(i+1)+" · "+x.areas.join(", "):""):[])].filter(Boolean).join("\n"),
  samples:chosen.map(x=>({title:x.title.trim(),body:x.body.trim(),observed_on:x.observed_on}))
 };
}
