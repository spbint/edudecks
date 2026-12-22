import type {Assistance} from "./progress";
import type {CleanEvidenceEntry} from "@/lib/clean/evidence/types";

export type Goal = {
 id:string; subject:string; strand:string; stage:string; title:string; description:string;
 reason:string; href?:string; judgement?:string|null;
};
export type Sample = {level?:Assistance;id:string;date:string;title:string;text:string;report:boolean;goal:string};
export type Observation = {level?:Assistance;goal:string;date:string;text:string;report:boolean};
export function validDay(day:string){
 return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;
}
export function individual(entry:CleanEvidenceEntry,family:string,learner:string){
 return entry.verifiedIndividual===true&&!!family&&!!learner&&entry.familyId===family&&entry.learnerId===learner&&entry.includeInPortfolio===true
  &&entry.participantLearnerCount===1
  &&entry.participantLearnerIds?.length===1&&entry.participantLearnerIds[0]===learner
  &&validDay(entry.observedOn)&&!!entry.whatHappened.trim();
}
export function timeline(samples:Sample[],goal:string,from:string,to:string){
 if(!validDay(from)||!validDay(to)||to<from)return [];
 const seen=new Set<string>();
 return samples.filter(x=>{
  if(seen.has(x.id)||x.goal!==goal||!validDay(x.date)||x.date<from||x.date>to)return false;
  seen.add(x.id);return true;
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
// Represent the starting point and recent work, without ranking attainment.
export function assemble(rows:Sample[]){
 const eligible=rows.filter(r=>r.report);
 return (eligible.length<=4?eligible:[eligible[0],...eligible.slice(-3)]).map(r=>r.id);
}
export const approaches=[
 ["Model together","Show one example and talk through each choice. Invite the learner to try the next step with you.","Which prompt helped? What could they do when you stepped back?"],
 ["Practise independently","Try a familiar example. Give time to think before offering a prompt.","What did they do independently? How did they check the result?"],
 ["Apply somewhere new","Change the materials or setting and ask the learner to choose a strategy.","What transferred to the new situation? What still needed support?"]
];
export const supports=[
 ["Visual sequence","Draw the task as three pictures and let the learner point to the next step."],
 ["Hands-on materials","Use objects to build or demonstrate the idea before moving to symbols."],
 ["Communication choice","Accept speech, signing, pointing, drawing or a communication device."],
 ["Short sessions","Offer one small task, a pause and a chance to return later."]
];
