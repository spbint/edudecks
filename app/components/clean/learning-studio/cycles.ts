export type Plan = {
  goal:string; title:string; measure:string; strategy:string;
  started:string; due:string; total:number; baseline:number; target:number;
};
export type Check = {date:string; score:number; note:string};
export type Cycle = Plan & {
  id:string; revision:number; checks:Check[]; outcome:string|null; reflection:string|null;
};
export type Change = {checks:Check[]} | {outcome:string;reflection:string};
export type CycleStore = {
  list:()=>Promise<Cycle[]>;
  create:(plan:Plan)=>Promise<Cycle>;
  update:(cycle:Cycle,change:Change)=>Promise<Cycle>;
};
export function practiceStore(seed:Cycle[]=[]):CycleStore {
  let rows:Cycle[]=seed;
  return {
    async list(){return rows},
    async create(plan){
      if(rows.some(x=>x.goal===plan.goal&&!x.outcome))throw Error();
      const cycle={...plan,id:crypto.randomUUID(),checks:[],revision:0,outcome:null,reflection:null};
      rows=[cycle,...rows];
      return cycle;
    },
    async update(cycle,change){
      if(!rows.some(x=>x.id===cycle.id&&x.revision===cycle.revision&&!x.outcome))throw Error();
      const next={...cycle,...change,revision:cycle.revision+1};
      rows=rows.map(x=>x.id===cycle.id?next:x);
      return next;
    }
  };
}
export function offset(date:string,days:number){
  return new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10);
}
export function reminder(c:Cycle,today:string){
  if(c.outcome)return "Reviewed · "+c.outcome;
  if(c.due<today)return "Review overdue";
  if(c.due===today)return "Review today";
  return c.due<=offset(today,7)?"Review this week":"In progress";
}
export function achievement(c:Cycle){
  const last=c.checks[c.checks.length-1];
  if(!last)return "Awaiting a follow-up check";
  const delta=last.score-c.baseline;
  const change=delta===0?"No change":Math.abs(delta)+(delta>0?" more":" fewer")+" correct";
  return change+" compared with baseline · "+(last.score>=c.target?"Target reached on latest check":"Below target on latest check");
}
