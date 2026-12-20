export type Value=number|null;
export type Position={files:Value;current_count:Value;late:Value;overdue:Value};
const measures={
 files:"Open files",current_count:"Current registrations, including conditional",conditional:"Current conditional approvals",
 expired:"Expired registrations",initial:"Pending applications",renewals:"Pending renewals",
 suspended:"Suspended registrations",registration_closed:"Closed registrations on open files",
 checks_open:"Conditions awaiting verification",checks_late:"Overdue condition checks",
 late:"Overdue evidence requests",ready:"Evidence awaiting assessment",waiting:"Interventions awaiting family",
 overdue:"Overdue intervention responses",responses:"Family responses awaiting staff"
};
type Summary=Record<keyof typeof measures,Value>;
export type Peer={authority:string;jurisdiction:string|null;today:string;summary:Summary};
export type ExecutiveReport=Peer&{edition:number;generated:string;status:"preview";reference?:string;
 minimum:number;capacity:number;owners:Value;atLimit:Value;
 trend:(Position&{cutoff:string})[];regions:(Position&{label:string})[]|null;
 quality:{cutoff:string;completed:Value;sufficient:Value;clarified:Value}[];
 support:{opened:Value;resolved:Value;referred:Value;active:Value;late:Value;referrals:Value;formal:Value;formalResolved:Value;from:string;to:string};
 forecast:{from:string;to:string;work:Value;expiring:Value;filed:Value}[]};
export type Sheet={heading:string;description:string;columns:string[];rows:(string|Value)[][]};
export const display=(n:Value)=>n===null?"Withheld":n.toLocaleString("en-AU");
export function percent(n:Value,d:Value){
 if(n===null||d===null)return "Withheld";
 if(!d)return "No cohort";
 return (100*n/d).toFixed(1)+"%";
}
export function slots(work:Value,perOfficer:number){
 if(work===null||!Number.isInteger(perOfficer)||perOfficer<1||perOfficer>1000)return null;
 return Math.ceil(work/perOfficer);
}
export function change(before:Value,now:Value){
 if(before===null||now===null)return "Change withheld";
 const n=now-before;
 return n===0?"No change":(n>0?"Up ":"Down ")+Math.abs(n);
}
export const scope="Fictional preview for internal review only. No statutory determination or filing. Figures cover currently visible open general enrolment files, including invitations. Held, conflicted, closed enrolments and the separate Tasmania pilot are excluded. Dates use UTC.";
export const privacy="Withheld includes small counts of 1–4, small complementary groups and related cells. Withheld values must not be treated as zero.";
export const positionHeaders=["Files","Current","Evidence overdue","Interventions overdue"];
export const position=(x:Position)=>[x.files,x.current_count,x.late,x.overdue];
export function sheets(r:ExecutiveReport):Sheet[]{
 const s=r.support;
 return [
  {heading:"Registration and oversight",description:"Counts can overlap. An open file can have a closed registration. Outstanding conditions are separate from formal interventions.",
   columns:["Measure","Files"],rows:(Object.keys(measures) as (keyof Summary)[]).map(k=>[measures[k],r.summary[k]])},
  {heading:"Six-month trend",description:"Month-end positions and the current day, reconstructed for files still open and visible. Earlier totals can change as files close.",
   columns:["As at",...positionHeaders],rows:r.trend.map(x=>[x.cutoff,...position(x)])},
  {heading:"Renewals and scheduled work",description:"Each file counts once per band for expiry, a condition check or a support review. Current pending applications, renewals and evidence assessments, plus overdue checks, enter the first band. Bands can overlap by file. Future applications are unknown.",
   columns:["From","Through","Files to review","Expiring","Renewal filed"],rows:r.forecast.map(x=>[x.from,x.to,x.work,x.expiring,x.filed])},
  {heading:"Officer workload",description:"Assigned owners of visible open files, including invitations. This planning threshold can differ from the active case count in Monitoring. This is not an available staffing estimate.",
   columns:["Measure","Count"],rows:[["Assigned owners",r.owners],["Caseload threshold",r.capacity],["Owners at or above threshold",r.atLimit]]},
  {heading:"Intervention follow-through",description:"First opening per file from "+s.from+" to "+s.to+", with 30 complete days of follow-up. Counts include resolutions through day 30. Referral and closure can overlap. Closure alone does not establish improvement.",
   columns:["Cohort","Opened","Closed within 30 days","Closure rate"],rows:[
    ["Internal support",s.opened,s.resolved,percent(s.resolved,s.opened)],
    ["Formal intervention",s.formal,s.formalResolved,percent(s.formalResolved,s.formal)]]},
  {heading:"Support activity",description:"Open support plans are measured today. Referrals in the earlier cohort are counted through closure or day 30, whichever comes first.",
   columns:["Measure","Files"],rows:[["Open plans",s.active],["Open registrar referrals",s.referrals],["Overdue plan follow-ups",s.late],["Cohort referred within 30 days",s.referred]]},
  {heading:"Evidence review outcomes",description:"Latest recorded finding per file each month. Clarification means the finding followed a family reply. It can overlap with a sufficient finding. These are review indicators, not measures of attainment.",
   columns:["Month through","Completed","Sufficient","Sufficient rate","After clarification"],rows:r.quality.map(q=>[q.cutoff,q.completed,q.sufficient,percent(q.sufficient,q.completed),q.clarified])},
  {heading:"Regional comparison",description:"Regions reflect officer team assignments. When any region is too small, the full breakdown is withheld. A sensitive metric is withheld across all regions.",
   columns:["Team region",...positionHeaders],rows:r.regions?.map(x=>[x.label,...position(x)])??[["Withheld",null,null,null,null]]}
 ];
}
function csvCell(v:string|Value){
 if(typeof v==="number")return String(v);
 const clean=(v??"Withheld").replace(/[\x00-\x1f]/g," ");
 return '"'+(/^[\s\u200b-\u200f]*[=+@-]/.test(clean)?"'":"")+clean.replaceAll('"','""')+'"';
}
function meta(r:ExecutiveReport){
 if(!r.reference||r.status!=="preview")throw Error("Missing export reference");
 return [r.reference,r.authority,r.jurisdiction??"Unmapped",r.generated,"Preview v"+r.edition];
}
export function regulatoryCSV(r:ExecutiveReport){
 const prefix=meta(r);
 const rows:(string|Value)[][]=[["Report reference","Authority","Profile","Generated UTC","Edition","Section","Group","Metric","Value","Definition"]];
 for(const s of sheets(r)){
  for(const row of s.rows){
   const range=s.columns[1]==="Through";
   for(let i=range?2:1;i<row.length;i++)rows.push([...prefix,s.heading,range?row[0]+" to "+row[1]:row[0],s.columns[i],row[i],s.description]);
  }
  if(!s.rows.length)rows.push([...prefix,s.heading,"","Status","No records",s.description]);
 }
 rows.push([...prefix,"Notes","","Scope","",scope],[...prefix,"Notes","","Disclosure control","",privacy]);
 return "\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
}
function html(v:string|Value){
 return String(v??"Withheld").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}
export function printable(r:ExecutiveReport){
 const parts=meta(r);
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>MyLearna | Regulatory briefing</title><style>body{font:15px/1.45 system-ui;color:#162147;margin:28px auto;max-width:920px;padding:0 12px}section{break-inside:avoid}h2{color:#124f62}table{border-collapse:collapse;width:100%;font-size:13px}td,th{padding:6px;text-align:right;border-bottom:1px solid #b7c2d8;overflow-wrap:anywhere}td:first-child,th:first-child{text-align:left}thead{background:#eef3ff}p{overflow-wrap:anywhere}@media print{body{font-size:11pt;margin:0}tr{break-inside:avoid}}</style></head><body><strong>MYLEARNA GOVERNANCE · DRAFT</strong><h1>Regulatory briefing</h1><p>'+
  parts.map(html).join(" · ")+"</p><p>"+html(scope)+"</p><p>"+html(privacy)+"</p>"+
  sheets(r).map(s=>"<section><h2>"+html(s.heading)+"</h2><p>"+html(s.description)+"</p><table><thead><tr>"+
   s.columns.map(x=>"<th>"+html(x)+"</th>").join("")+"</tr></thead><tbody>"+
   (s.rows.map(row=>"<tr>"+row.map(x=>"<td>"+html(x)+"</td>").join("")+"</tr>").join("")||'<tr><td>No records</td></tr>')+
   "</tbody></table></section>").join("")+"<p>Internal review by _______________________ &nbsp; Date ___________________</p></body></html>";
}
