export type Counts={files:number;current_count:number;late:number;overdue:number};
export type Summary=Counts & {
 suspended?:number;registration_closed?:number;checks_open?:number;checks_late?:number;
 kind:"all"|"region"|"officer"|"cohort";label:string;ready:number;soon:number;
 waiting:number;responses:number;initial:number;renewals:number;conditional:number;expired:number;
 first30:number;next30:number;final30:number;filed:number;
};
export type Report={pilot?:PilotTotals;today:string;rows:Summary[];trend:(Counts & {cutoff:string})[]};

export function reportConsistent(report:Report){
 if(!Array.isArray(report?.rows)||!Array.isArray(report.trend))return false;
 const totals=report.rows.filter(r=>r.kind==="all");
 if(totals.length!==1)return false;
 const c=totals[0];
 const count=(n:number)=>Number.isSafeInteger(n)&&n>=0;
 const valid=(row:Counts)=>[row.files,row.current_count,row.late,row.overdue].every(count)&&row.current_count<=row.files;
 return report.rows.every(valid)&&report.trend.every(valid)
  &&[c.first30,c.next30,c.final30,c.filed,c.ready,c.soon,c.initial,c.renewals,c.waiting,c.responses,c.expired,c.conditional].every(count)
  &&c.filed<=c.first30+c.next30+c.final30
  &&c.first30+c.next30+c.final30<=c.files
  &&(report.pilot==null||pilotReconciles(report.pilot));
}

function cell(value:string|number){
 if(typeof value==="number")return String(value);
 const clean=value.replace(/[\x00-\x1f]/g," ");
 return '"'+(/^\s*[=+@-]/.test(clean)?"'":"")+clean.replaceAll('"','""')+'"';
}
export function executiveCSV(name:string,report:Report){
 const headers=["Fictional authority","As at UTC","Breakdown","Group","Open files","Current incl conditional",
  "Evidence overdue","Interventions overdue","Ready for review","Evidence due 0–7 days","Awaiting action incl overdue",
  "Responses to review","Applications pending","Renewals pending","Current conditional","Expired",
  "Expiry 0–30 days","Expiry 31–60 days","Expiry 61–90 days","Renewals filed within expiry bands",
  "Suspended registrations","Closed registrations","Outstanding condition checks","Overdue condition checks"];
 const rows=report.rows.filter(r=>r.kind!=="officer").map(r=>[name,report.today,r.kind,r.label,r.files,r.current_count,
  r.late,r.overdue,r.ready,r.soon,r.waiting,r.responses,r.initial,r.renewals,r.conditional,r.expired,r.first30,r.next30,r.final30,r.filed,
  r.suspended??"",r.registration_closed??"",r.checks_open??"",r.checks_late??""]);
 const trend=report.trend.map(r=>[name,r.cutoff,"History of visible open files","Authority",r.files,r.current_count,
  r.late,r.overdue,...Array(headers.length-8).fill("")]);
 return "\uFEFF"+[headers,...rows,...trend].map(row=>row.map(cell).join(",")).join("\r\n");
}

export type PilotTotals=Record<"total"|"active"|"invited"|"expired"|"blocked"|"closed"|"pending"|"approved"|"conditional"|"refused"|"registered"|"awaiting",number>;
export function pilotReconciles(p:PilotTotals){
 return Object.values(p).every(n=>Number.isSafeInteger(n)&&n>=0)
  && p.total===p.active+p.invited+p.blocked+p.closed && p.expired<=p.invited
  && p.active===p.pending+p.approved+p.conditional+p.refused
  && p.registered+p.awaiting===p.approved+p.conditional;
}

export type PilotStatus={version?:number;decision?:string|null;registered?:boolean};
export function pilotStatus(p:PilotStatus){
 const label=p.decision==="conditional"?"Approved with conditions":p.decision==="approve"?"Approved":p.decision==="refuse"?"Refused":"Awaiting decision";
 return label+(p.registered?" · Registered":p.decision==="approve"||p.decision==="conditional"?" · Awaiting registration":"");
}
