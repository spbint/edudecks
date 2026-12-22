import {offset,type Cycle} from "./cycles";
import {progress,activities} from "./progress";
import type {Goal,Sample} from "./model";

export type LearnerRef={id:string;name:string};
export type Destination={learner:string;goal:string;plan?:string};
export type Evidence={
 goals:Pick<Goal,"id"|"subject"|"title"|"judgement">[];
 samples:Sample[];
 limited?:boolean;
};
export type Snapshot={evidence:Evidence|null;cycles:Cycle[]|null};

function result(c:Cycle){
 const last=c.checks[c.checks.length-1];
 if(!last)return "Waiting for first check";
 const gain=last.score-c.baseline;
 return c.baseline+" → "+last.score+" of "+c.total+" ("+(gain>0?"+":"")+gain+") · Target "+c.target+" · "+last.date;
}
export function comparison(c:Cycle,all:Cycle[]){
 const previous=all.filter(p=>p.goal===c.goal&&p.id!==c.id&&p.outcome&&p.started<c.started&&p.total===c.total&&
   p.measure.trim()===c.measure.trim()&&p.checks.length&&p.checks[p.checks.length-1].date<=c.started)
   .sort((a,b)=>b.started.localeCompare(a.started))[0];
 return {now:result(c),before:previous?result(previous):null,previousStart:previous?.started};
}
export function week(data:Snapshot,today:string){
 const horizon=offset(today,6);
 const plans=(data.cycles??[]).filter(c=>!c.outcome).sort((a,b)=>a.due.localeCompare(b.due));
 const reviews=plans.filter(c=>c.due<=horizon);
 const checks=plans.flatMap(plan=>{
  const last=plan.checks[plan.checks.length-1]?.date??plan.started;
  const suggested=offset(last,7);
  return plan.due>horizon&&suggested<=horizon?[{plan,suggested:suggested<today?today:suggested}]:[];
 });
 const grouped=new Map<string,Sample[]>();
 for(const row of data.evidence?.samples??[]){
  if(!row.level)continue;
  const rows=grouped.get(row.goal)??[];
  rows.push(row);grouped.set(row.goal,rows);
 }
 const skills=(data.evidence?.goals??[]).map(g=>{
  const signal=progress(grouped.get(g.id)??[],g.id,today);
  const secure=g.judgement==="Secure"||g.judgement==="Strong";
  const developing=g.judgement==="Developing"||g.judgement==="Still developing";
  const independent=signal.pace===2;
  const mixed=(secure&&signal.review)||(developing&&independent);
  const support=!mixed&&(!!signal.review||developing);
  const strong=!mixed&&(secure||independent);
  const reason=[
    g.judgement&&g.judgement!=="Not assessed yet"?"Recorded assessment · "+g.judgement:"",
    signal.review?"Help on two recent days":independent?"Independent on two recent days":""
  ].filter(Boolean).join(" · ");
  const pace=mixed?1:support?0:strong?2:signal.pace;
  return {...g,support,strong,mixed,reason,activity:activities(g.subject)[pace],history:signal.history,
    rank:mixed?0:signal.review?1:developing?2:signal.history.length&&!strong?3:strong?4:5};
 }).sort((a,b)=>a.rank-b.rank);
 const priority=skills.find(s=>s.rank<5);
 return {reviews,checks,skills,priority,plans,
   support:skills.some(x=>x.support),strengths:skills.filter(x=>x.strong),
   revisit:skills.filter(x=>x.support||x.mixed)};
}
