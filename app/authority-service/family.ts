import type {FileSummary} from "./registration";
import type {Details} from "./pathways";
import type {State} from "./review/queue";

export type Destination="mapping"|"registrations"|"messages"|"pathways"|"queue";
export type Guide={
 name:string;profile:string;zone:string;day:string;revision:number;mapping:number;
 options:{label:string;enabled:boolean}[];check:boolean;sources:{title:string;url:string;state:string}[];
 question:"grade"|"continuing"|"nsw_prior"|"special_school"|"welsh_roll"|"sc_withdrawal"|"ni_on_roll"|"ri_home_test"|"fl_end"|"nc_request"|"va_scope"|"wa_transfer"|"mn_scope"|"nh_trigger"|"wv_notice"|"sc_route"|"us_move"|"la_bese"|"md_local"|"ne_late"|"wi_late"|"ak_independent"|"az_route"|"in_transfer"|"ia_route"|"mi_nonpublic"|"mo_under16"|"nj_route"|"ut_first"|"wy_esa"|"al_route"|"ca_route"|"ct_withdraw"|"ks_new"|"ms_late"|"mt_request"|"nv_route"|"nm_first"|"sd_route"|"tn_route"|"vt_route"|"dc_route"|"vic_route"|"tx_route"|"qld_route"|null;choices:(number|boolean)[];
 variants:Record<string,{routes?:string[]|null;reuse?:string|null;edition?:{version:number;wording:string;citation:string;from:string}|null;label:string;basis:string;status:string;opens:string|null;due:string|null;missing:string[]}[]>;
 projection:{coverage:{area:string;status:string}[];arrangements:Details[]};pending:number;
};
export type FamilyCase={file:FileSummary;evidence:{state:State;focus?:string;due?:string};
 replies:string[];unacknowledged:number;guide:Guide|null};
export type FamilyData={today:string;checked:string;role:"guardian";items:FamilyCase[]};
export type Task={label:string;to:Destination;date?:string|null;rank:number};
export function tasks(item:FamilyCase,today:string){
 const {file:f,evidence:e}=item;
 const rows:Task[]=[];
 function add(label:string,to:Destination,date?:string|null){
  rows.push({label,to,date,rank:date&&date<today?0:date===today?1:date?2:3});
 }
 if(f.phase==="open"){
  if(!f.version)add("Apply for registration","registrations");
  if(f.intervention==="intervene")add("Respond to the authority","registrations",f.deadline);
  if(f.outcome&&!f.pending&&f.expiry&&Date.parse(f.expiry)-Date.parse(today)<=30*86400000)
   add("Review renewal options","registrations",f.expiry);
 }
 if(e.state==="waiting")add("Submit evidence","queue",e.due);
 if(e.state==="asked")add("Answer the evidence follow-up","queue");
 for(const date of item.replies)add("Reply to the officer","messages",date);
 if(item.unacknowledged)add("Acknowledge messages ("+item.unacknowledged+")","messages");
 return rows.sort((a,b)=>a.rank-b.rank||(a.date??"").localeCompare(b.date??""));
}
export function ordered(data:FamilyData){
 return data.items.map(item=>({item,actions:tasks(item,data.today)})).sort((a,b)=>
  (a.actions[0]?.rank??4)-(b.actions[0]?.rank??4)||
  (a.actions[0]?.date??"").localeCompare(b.actions[0]?.date??"")||
  a.item.file.name.localeCompare(b.item.file.name));
}
export function progress(item:FamilyCase){
 const {file,evidence}=item;
 const list=[{label:"Registration application submitted",done:file.version>0}];
 if(file.pending==="renew")list.push({label:"Renewal submitted",done:true});
 if(file.intervention)list.push({label:"Response submitted",done:file.intervention==="respond"});
 if(["waiting","ready","asked","done"].includes(evidence.state))
  list.push({label:"Initial evidence submitted",done:evidence.state!=="waiting"});
 if(evidence.state==="asked")list.push({label:"Follow-up answered",done:false});
 return list;
}
