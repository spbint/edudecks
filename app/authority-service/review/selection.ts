import { readCaptureReflection } from "@/lib/clean/evidence/captureReflection";
import { evidenceTextForSharing as clean } from "@/lib/clean/evidence/reportText";
import type { CleanEvidenceEntry } from "@/lib/clean/evidence/types";
import type { CleanCalendarItem } from "@/lib/clean/calendar/types";
import { parseCurriculumContextFromNodeIds } from "@/lib/clean/evidence/curriculumContext";
import { dayKey } from "./queue";

export type Source = {
  family: string; learner: string;
  entries?: {evidence: CleanEvidenceEntry; path?: string | null}[];
  calendar?: CleanCalendarItem[];
  report?: {bytes: Uint8Array; url: string; period?: string};
};
export type Choice = {
  id: string; date: string; title: string; body: string; area: string; parent: string;
  student: string; updatedAt?:string|null; path?: string | null; kind: string;
};
export function choices(source:Source, learner:string):Choice[] {
  if (!learner || (source.learner && source.learner !== learner)) return [];
  const out:Choice[]=[];
  if(source.report) return [{id:"report",date:dayKey(new Date()),title:"Homeschool learning record",
    body:source.report.period || "Full learning record attached",area:"",parent:"",student:"",kind:"Reviewed PDF"}];
  for (const {evidence:e,path} of source.entries ?? []) {
    if(e.familyId!==source.family || e.learnerId!==learner || !e.includeInPortfolio ||
       (e.participantLearnerCount??1)>1 || e.participantLearnerIds?.some(id=>id!==learner)) continue;
    const r=readCaptureReflection(e.reflection);
    const curriculum=parseCurriculumContextFromNodeIds(e.curriculumNodeIds??[]);
    const area=[...new Set([e.learningArea,curriculum?.learningAreaLabel,
      curriculum?.curriculumElementLabel,curriculum?.authorityEvidenceAreaLabel].filter(Boolean))].join(" · ");
    out.push({id:"e"+e.id,updatedAt:e.updatedAt,date:e.observedOn,title:clean(e.title||"")||"Learning moment",
      body:clean(e.whatHappened),area:clean(area),parent:clean(r.parentNote),
      student:clean(r.learnerReflection),kind:"Portfolio",path});
  }
  for(const c of source.calendar ?? []) {
    if(c.familyId!==source.family || c.learnerId!==learner) continue;
    out.push({id:"c"+c.id,updatedAt:c.updatedAt,date:c.plannedDate,title:clean(c.title)||"Calendar activity",
      body:clean(c.description||""),area:clean(c.learningArea||""),parent:"",student:"",
      // observed_on remains the checked source key. A check-off records a
      // family action, never an attendance claim or a verified observation.
      kind:c.completedAt
        ? "Calendar · marked complete · planned for "+c.plannedDate+
          (Number.isFinite(Date.parse(c.completedAt))?" · checked off "+new Date(c.completedAt).toISOString().slice(0,10)+" UTC":"")
        : "Calendar · planned only · planned for "+c.plannedDate});
  }
  return out.sort((a,b)=>b.date.localeCompare(a.date));
}
export function sample(item:Choice, options:string[], photo:number) {
  const body=[item.kind,item.body,options.includes("area")&&item.area&& "Curriculum: "+item.area,
    options.includes("parent")&&item.parent&&"Parent reflection: "+item.parent,
    options.includes("student")&&item.student&&"Student reflection: "+item.student,
    photo&&"Attached photo "+photo].filter(Boolean).join("\n\n");
  return {title:item.title,observed_on:item.date,body};
}
