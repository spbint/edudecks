export const views={week:"Family dashboard",observe:"Observe this step",story:"Learning story",ilp:"Individual plan",plan:"Learning Studio"};
export type View=keyof typeof views;
export function studioHref(view:View,learner:string,goal?:string){
 const params=new URLSearchParams({studio:view});
 if(learner)params.set("learner_id",learner);
 if(goal)params.set("goal",goal);
 return "/my-learna?"+params;
}
export function resolveStudio(params:Pick<URLSearchParams,"getAll">,allowed:string[],validGoal:(id:string)=>boolean){
 const [raw,...duplicates]=params.getAll("studio");
 if(raw===undefined)return null;
 const [learner,...others]=[...params.getAll("learner_id"),...params.getAll("learnerId")];
 const [goal,...extra]=params.getAll("goal");
 if(!Object.prototype.hasOwnProperty.call(views,raw)||duplicates.length||others.length||extra.length||
    (learner!==undefined?!allowed.includes(learner):raw!=="week")||
    (goal!==undefined&&(!goal||raw==="week"||!validGoal(goal))))return "unavailable" as const;
 return {view:raw as View,learner,goal};
}
