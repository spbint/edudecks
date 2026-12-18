export const officers=["Mira Bell","Dev Patel","Alex Park"];
type Status="Draft"|"Application"|"Current"|"Evidence due"|"Submitted"|"Intervention"|"Response"|"Renewal due"|"Renewal pending";
type Learner={name:string;family:string;officer:number;status:Status;note:string};
export const learners:Learner[]=[
 {name:"Ari Wells",family:"Wells",officer:0,status:"Draft",note:"A new family proposes a coastal habitats project with a field journal and weekly measurements."},
 {name:"Nia Brooks",family:"Brooks",officer:1,status:"Evidence due",note:"The officer requested a work sample showing how Nia compares quantities and explains a strategy."},
 {name:"Kit Rowan",family:"Rowan",officer:2,status:"Intervention",note:"A requested reading update is eight days overdue. The family needs an alternative to uploading a video."},
 {name:"Sam Reed",family:"Reed",officer:0,status:"Renewal due",note:"Registration expires on 4 May. The last evidence review is complete and there are no outstanding visit actions."},
 {name:"Eli Moss",family:"Moss",officer:1,status:"Current",note:"The next review will cover a garden design and scale drawing."},
 {name:"Zoe Birch",family:"Birch",officer:2,status:"Current",note:"A family visit confirmed the next reading goal."},
 {name:"Jules Hart",family:"Hart",officer:2,status:"Evidence due",note:"A science observation log is due next week."},
 {name:"Lou Vale",family:"Vale",officer:0,status:"Current",note:"The family completed its annual review in March."},
 {name:"Max Finch",family:"Finch",officer:1,status:"Renewal due",note:"The renewal window is open. The family is preparing its learning plan."},
 {name:"Tia Cove",family:"Cove",officer:1,status:"Current",note:"The latest project documented seasonal changes at a wetland."},
 {name:"Rae Lane",family:"Lane",officer:0,status:"Current",note:"The officer recorded progress in written explanations."},
 {name:"Lee Wood",family:"Wood",officer:2,status:"Application",note:"An application is waiting for registrar consideration."}
];
type Scene={id:number;role:"Family"|"Officer"|"Registrar";date:string;title:string;detail:string;action:string;event:string;next:Status};
export const scenes:Scene[]=[
 {id:0,role:"Family",date:"12 Apr",title:"Apply for registration",detail:"We will map two rock pools, measure water temperature and compare species. We will share a chart and a short explanation at the first review.",action:"Submit application",event:"Learning plan submitted",next:"Application"},
 {id:0,role:"Registrar",date:"13 Apr",title:"Consider the application",detail:"Mira has checked the plan and confirmed the family connection. The proposed activities, evidence and review arrangements are recorded. The registrar makes the decision.",action:"Approve registration",event:"Registration approved for 12 months",next:"Current"},
 {id:1,role:"Family",date:"14 Apr",title:"Share selected evidence",detail:"Nia measured ¾ cup and ⅔ cup. “I used twelfths because nine twelfths is more than eight.” The family shares this explanation and the measurement table. Other journal entries stay private.",action:"Share selected sample",event:"Measurement sample shared",next:"Submitted"},
 {id:1,role:"Officer",date:"15 Apr",title:"Record a review finding",detail:"The comparison is correct and the explanation shows equivalent fractions. At the next review, ask Nia to use a number line with unfamiliar denominators.",action:"Record evidence as sufficient",event:"Evidence accepted and next goal recorded",next:"Current"},
 {id:2,role:"Officer",date:"15 Apr",title:"Follow up an overdue action",detail:"The registrar can see the escalation. Alex offers a written reading record in place of video and agrees on a revised response date of 22 April.",action:"Record agreed alternative",event:"Written alternative agreed, due 22 April",next:"Intervention"},
 {id:2,role:"Family",date:"18 Apr",title:"Respond to the intervention",detail:"We read two versions of the same story. Kit retold both endings and identified a clue that changed the meaning. We have included the dated reading log.",action:"Submit reading log",event:"Family response received",next:"Response"},
 {id:2,role:"Officer",date:"19 Apr",title:"Resolve the intervention",detail:"Alex checks the dated observations against the request. The reading log answers the outstanding question. Closing the intervention leaves the original registration in place.",action:"Resolve intervention",event:"Intervention resolved after review",next:"Current"},
 {id:3,role:"Family",date:"20 Apr",title:"Request renewal",detail:"The family reviews the completed year and proposes a new project on local transport, combining timetables, journey costs and persuasive writing.",action:"Submit renewal",event:"Renewal submitted before expiry",next:"Renewal pending"},
 {id:3,role:"Registrar",date:"21 Apr",title:"Decide the renewal",detail:"The current registration remains valid until 4 May. Mira has reviewed the new plan and confirmed that no intervention remains open. The registrar can extend registration through 4 May 2028.",action:"Approve renewal",event:"Registration renewed through 4 May 2028",next:"Current"}
];
export function snapshot(step:number){
 const cases=learners.map((learner,id)=>{
  const events=scenes.slice(0,step).filter(scene=>scene.id===id);
  return {...learner,id,events,status:events.at(-1)?.next??learner.status};
 });
 const workload=officers.map((name,i)=>{
  const assigned=cases.filter(c=>c.officer===i);
  return {name,total:assigned.length,open:assigned.filter(c=>c.status!=="Current").length};
 });
 return {cases,workload,open:workload.reduce((sum,o)=>sum+o.open,0),
  interventions:cases.filter(c=>["Intervention","Response"].includes(c.status)).length,
  renewals:cases.filter(c=>c.status.startsWith("Renewal")).length,
  decisions:cases.filter(c=>["Application","Renewal pending"].includes(c.status)).length};
}
