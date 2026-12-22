import {listCleanAssessmentSkillStatuses} from "@/lib/clean/assessments/client";
import {listCleanEvidenceEntries} from "@/lib/clean/evidence/client";
import {buildUnifiedPathwayStepStateIndex} from "@/lib/clean/pathways/pathwayStepState";
import {individual} from "./model";
import {readHelp} from "./progress";
import {familyCycles} from "./familyCycles";
import type {Evidence,Snapshot} from "./week";

async function curriculum(family:string,id:string){
 const [entries,statuses]=await Promise.all([
  listCleanEvidenceEntries(family,{learnerId:id,limit:250}),
  listCleanAssessmentSkillStatuses(family,id)
 ]);
 const index=buildUnifiedPathwayStepStateIndex({
  evidenceEntries:entries.filter(e=>individual(e,family,id)),
  assessmentStatuses:statuses.filter(s=>s.familyId===family&&s.learnerId===id)
 });
 const result:Evidence={goals:[],samples:[],limited:entries.length>=250};
 for(const state of index.values()){
  const step=state.registryItem;
  if(!state.linkedEvidenceEntries.length&&!state.assessmentConfidence)continue;
  result.goals.push({id:step.id,title:step.stepTitle,subject:step.subjectTitle,judgement:state.assessmentConfidence});
  for(const entry of state.linkedEvidenceEntries){
   const level=readHelp(step.id,entry.curriculumNodeIds);
   if(level)result.samples.push({id:entry.id,date:entry.observedOn,level,goal:step.id,text:"",title:"",report:false});
  }
 }
 return result;
}
export async function loadWeek(family:string,id:string):Promise<Snapshot>{
 const [evidence,cycles]=await Promise.all([
  curriculum(family,id).catch(()=>null),
  familyCycles(family,id).list().catch(()=>null)
 ]);
 return {evidence,cycles};
}
