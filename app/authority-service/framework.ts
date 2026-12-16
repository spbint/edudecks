export type Policy={
  name:string;registration:string;cycle:"term"|"year";days:number;focus:string;
  evidence:string;criteria:string;sufficient:string;visit:string;
};
export type Framework={revision:number;published_at:string;policy:Policy|null};
export function requestDefaults(f:Framework,now=new Date()){
  const p=f.policy;
  if(!p)return null;
  const due=new Date(now);
  due.setUTCDate(due.getUTCDate()+p.days);
  const prompt=[
    "Framework v"+f.revision+" · "+p.name,
    "Evidence requested · "+p.evidence,
    "Assessment criteria · "+p.criteria,
    "If sufficient · "+p.sufficient,
    "For discussion at the next visit · "+p.visit
  ].join("\n");
  return {focus:p.focus,prompt,due:due.toISOString().slice(0,10),cycle:p.cycle,days:p.days};
}
// Read the exact guidance sent with this request, never a newer framework.
export function sentGuidance(prompt:string){
  const match=/^Framework v[1-9]\d* · [^\n]+\nEvidence requested · [^\n]+\nAssessment criteria · ([^\n]+)\nIf sufficient · ([^\n]+)\nFor discussion at the next visit · ([^\n]+)(?:\n\nEvidence checklist · [^\n]+)?$/.exec(prompt);
  return match?{criteria:match[1],sufficient:match[2],visit:match[3]}:null;
}
