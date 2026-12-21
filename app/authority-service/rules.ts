export type Rule={
 id:string;label:string;basis:string;owner:string;module:string;
 mode:"safeguard"|"local"|"optional"|"required"|"prohibited";
 when?:Record<string,boolean|number>;window?:{anchor:string;start:number;end:number;calculation?:string};
 handling?:string;choices?:string[];
};
export type Profile={
 configuration?:import("./configuration").Baseline|null;
 profile:string;revision:number;zone:string;today:string;valid_from:string;valid_until:string|null;
 jurisdiction:string;pathway:string;rules:Rule[];sources?:Source[];
};
export type Preview={
 configuration?:import("./configuration").Baseline|null;
 profile:string;revision:number;day:string;zone:string;source:string;url:string|null;
 engine:number;review:boolean;preview:true;sources?:Source[];source_review?:boolean;enforceable?:false;
 items:(Rule&{status:string;reason:string;missing:string[];opens:string|null;due:string|null})[];
};
export const scOptions=["District approval","SCAIHS","Qualifying association"];
export const independentRoutes:Record<string,string[]>={
 "az_route": [
  "Start or resume ordinary home instruction",
  "Continue without interruption",
  "Terminate ordinary home instruction",
  "Defer instruction until age eight if eligible",
  "Empowerment Scholarship Account agreement"
 ],
 "ia_route": [
  "Independent private instruction (IPI)",
  "CPI 1 · Licensed instruction or supervision",
  "CPI 2 · No reporting",
  "CPI 2 · Dual enrolment or elected reporting"
 ],
 "nj_route": [
  "Other circumstances",
  "Enrolment refused without intent to appeal",
  "Withdrawal from high school"
 ]
};
export const completionRoutes:Record<string,string[]>={
 "al_route": [
  "Home-based private school",
  "Church school",
  "Private tutor"
 ],
 "ca_route": [
  "Own private school · ordinary annual filing",
  "Own private school · newly established",
  "Existing private school program",
  "Public independent study",
  "Credentialed private tutor"
 ],
 "nv_route": [
  "Initial filing before instruction",
  "Withdrawal from public school",
  "Establishing Nevada residency",
  "Parent or child name or address changed",
  "Continuing without changes"
 ],
 "nc_route": ["Opening a school","Continuing with learners","Closing after the last learner leaves"],
 "sd_route": [
  "First alternative instruction",
  "Continuing in the same district",
  "Change of district or school enrolment"
 ],
 "tn_route": [
  "Independent home school",
  "Church-related umbrella school",
  "Accredited online school"
 ],
 "vt_route": [
  "First home study notice",
  "Continuing home study",
  "Withdrawal"
 ],
 "dc_route": [
  "Starting home instruction",
  "Continuing home instruction",
  "Discontinuing home instruction"
 ]
};
export const frameworkRoutes:Record<string,string[]>={
 "qld_route": [
  "New ongoing application",
  "Ongoing application awaiting decision",
  "Temporary 60-day registration",
  "Annual report and continuing",
  "Annual report without continuing",
  "Surrender registration"
 ],
 "vic_route": [
  "Applying for registration",
  "Registered home education",
  "Ceasing home education"
 ],
 "tx_route": [
  "Independent home education",
  "Leaving a public school",
  "Written district assurance request",
  "Returning to public school"
 ]
};
export const routeOptions:Record<string,string[]>={sc_route:scOptions,...independentRoutes,...completionRoutes,...frameworkRoutes};
export const factNames:Record<string,string>={
 us_move:"New residence in a different school district during the year?",
 ar_late:"Arkansas · Leaving public school after 15 August?",
 hi_change:"Hawaii · New school area or transition to another school level?",
 la_bese:"Louisiana · Using BESE approved home study?",
 md_local:"Maryland · Supervised by the local school system?",
 md_change:"Maryland · Home instruction status changed?",
 ne_late:"Nebraska · New resident or qualifying school switch after 15 July?",
 nd_exception:"North Dakota · Testing exception documented with the statement?",
 oh_withdraw:"Ohio · Withdrawing from public or nonpublic school?",
 wi_late:"Wisconsin · Starting after 15 October?",
 ga_test:"Georgia · End of grade 3 or next three-year assessment due?",
 us_year:"Any date in the calendar year of the filing deadline",
 us_start:"Home instruction start or New Mexico school establishment date",
 us_residence:"Residence established in the new district or Nevada state",
 us_receipt:"District receipt date (Ohio or Utah)",
 us_exit:"Withdrawal date or Arizona home instruction termination date",
 us_term:"Kentucky · School year start date",
 us_approval:"Louisiana · Prior approval date for renewal",
 ak_independent:"Alaska · Parent or guardian teaching at home outside a correspondence school?",
 in_transfer:"Indiana · Transferring from public school?",
 in_high:"Indiana · Withdrawing from high school for home instruction?",
 in_request:"Indiana · Authorised attendance record request received?",
 ia_request:"Iowa · Written IPI information request received?",
 ia_midyear:"Iowa · Moving or withdrawing from an accredited school during the year?",
 mi_nonpublic:"Michigan · Using exemption (a) alone or together with (f)?",
 mo_under16:"Missouri · Is the learner under 16 on the ordinary home school route?",
 mo_withdraw:"Missouri · Written notice and removal request received?",
 ut_first:"Utah · Initial notice still needed for this child?",
 wy_esa:"Wyoming · Participating in the ESA program?",
 az_route:"Arizona · Home instruction status",
 ia_route:"Iowa · Private instruction route",
 nj_route:"New Jersey · Notice circumstances",
 ct_withdraw:"Connecticut · Withdrawing from public school for parent-managed learning?",
 ct_covered:"Connecticut · Covered by the annual intent form after checking age, prior filings and exceptions?",
 ks_new:"Kansas · Establishing a new nonaccredited school?",
 ms_late:"Mississippi · Transferring after the annual deadline?",
 mt_request:"Montana · County superintendent requested attendance records?",
 nm_first:"New Mexico · First year of operation?",
 vt_evidence:"Vermont · No prior Vermont public school or home study enrolment?",
 dc_review:"DC · Written portfolio review request received?",
 al_route:"Alabama · Education provider",
 ca_route:"California · Instruction arrangement",
 nv_route:"Nevada · Filing event",
 nc_route:"North Carolina · Home school stage",
 sd_transition:"South Dakota · Date of school enrolment or district move",
 sd_route:"South Dakota · Alternative instruction status",
 tn_route:"Tennessee · School pathway",
 vt_route:"Vermont · Home study status",
 dc_route:"District of Columbia · Program status",
 vic_start:"Victoria · Starting at the beginning of a school year?",
 vic_request:"Victoria · Received a formal ongoing information request?",
 vic_year:"Victoria · Any date in the year of filing, before the next school year",
 vic_received:"Victoria · Date VRQA received the complete application",
 qld_decision:"Queensland · Approved-form receipt or receipt of the latest required further information under s 211",
 qld_anniversary:"Queensland · Next registration anniversary for this report",
 tas_prior:"Tasmania · Previously provided an approved program within the last 12 months?",
 tas_teen:"Tasmania · Has the learner turned 13?",
 tas_part:"Tasmania · Including part-time school attendance?",
 tas_visit:"Tasmania · Registration visit arranged?",
 tas_monitor:"Tasmania · Registrar conducting a continuing assessment?",
 tas_request:"Tasmania · Written request for information or documents?",
 tas_y10:"Tasmania · Applicable Year 10 equivalent transition?",
 qld_move:"Queensland · Has the usual home address changed during registration?",
 vic_orders:"Victoria · Court orders affecting education or parental responsibility?",
 vic_exemption:"Victoria · Requesting a learning area exemption?",
 vic_change:"Victoria · Registered details changed?",
 vic_more:"Victoria · Has VRQA requested more information?",
 qld_notice:"Queensland · Temporary registration confirmation date",
 qld_address:"Queensland · Usual home address changed on",
 vic_stop:"Victoria · Date home schooling ceased",
 tas_year:"Tasmania · Any date in the Year 10 equivalent calendar year",
 qld_route:"Queensland · Registration or reporting stage",
 tx_route:"Texas · Education or transfer stage",
 vic_route:"Victoria · Registration stage",
 sc_route:"South Carolina · Oversight option",
 fl_notice:"Florida · Written progress deficiency notice received?",
 fl_end:"Florida · Ending the home education program?",
 nc_request:"North Carolina · DNPE requested test results?",
 va_scope:"Virginia · At least six on September 30 of the school year?",
 va_probation:"Virginia · Probation confirmed by the division?",
 wa_transfer:"Washington · Transferring to a public or private school?",
 wa_progress:"Washington · Assessment indicates insufficient progress?",
 or_standard:"Oregon · Standard testing applies after grace period and individual plan review?",
 or_activity:"Oregon · Interscholastic participation?",
 or_request:"Oregon · ESD requested scores?",
 mn_scope:"Minnesota · Within statutory testing ages and without recognised accreditation exemption?",
 mn_low:"Minnesota · Additional evaluation threshold met?",
 nh_trigger:"New Hampshire · Withdrawing from public school or accessing RSA 193:1-c programs?",
 wv_notice:"West Virginia · Using the notice route under §18-8-1(c)(2)?",
 wv_low:"West Virginia · Annual assessment shows inadequate progress?",
 wv_repeat:"West Virginia · Second consecutive year of inadequate progress?",
 ma_evaluation:"Massachusetts · Suspected disability or re-evaluation due?",
 ri_home_test:"Rhode Island · Has the committee agreed to testing at home?",
 ri_online:"Rhode Island · Does the proposed plan use online instruction?",
 pa_idea:"Pennsylvania · Identified IDEA needs beyond gifted status alone?",
 ny_deficiency:"New York · Written IHIP deficiency notice received?",
 ny_probation:"New York · Has the district confirmed probation?",
 sc_withdrawal:"Scotland · Leaving a public school in this council area? Answer no for a closed school or after completing primary before starting secondary.",
 welsh_roll:"Wales · Leaving a school roll for full-time home education?",
 ni_on_roll:"Northern Ireland · Moving from a registered school place to home education?",
 welsh_placement:"Wales · Council-arranged special school placement?",
 welsh_aln:"Wales · Possible ALN for a child in scope who is not looked after?",
 attendance_order:"England · Attending under a school attendance order?",
 ni_statement:"Northern Ireland · Current statement of special educational needs?",
 special_school:"England · Withdrawing from a special school (SEN placement)",continuing:"Continuing an existing program",selected:"Selected for review",
 approved_exemption:"Exemption already approved for this review",previous_school:"Previously enrolled",
 district_service:"Participating in a district service",grade:"Grade",age:"Age",
 nsw_prior:"NSW · Same applicant previously registered this child",wa_leaver:"WA · Leaving a WA school",
 wa_new_year:"WA · Registering for the start of a school year",nt_request:"NT · Additional information requested",
 nt_change:"NT · Application details changed, child enrolled at school or home education ceased",nt_senior:"NT · Year 11 or 12",act_request:"ACT · Materials requested",
 departure:"WA · Last recorded attendance, participation or other s 23 compliance",school_year:"WA · Any date in the intended school year",
 change_date:"NT change, enrolment or cessation / Nevada name or address change",expiry:"Current program expiry",registration:"Registration date",request:"Request date",term_end:"End of term"
};
export function fieldsFor(rules:Rule[]){
 const facts=new Set<string>(),dates=new Set<string>();
 for(const r of rules){
  for(const name of Object.keys(r.when??{}))facts.add(name);
  if(r.window)dates.add(r.window.anchor);
  if(r.window?.calculation==="approval_anniversary")dates.add("us_year");
 }
 return {facts:[...facts],dates:[...dates],local:rules.filter(r=>r.mode==="local")};
}
export function scenario(rules:Rule[],form:FormData){
 const fields=fieldsFor(rules);
 const facts:Record<string,number|boolean>={},dates:Record<string,string>={},local:Record<string,boolean>={};
 for(const k of fields.facts){
  const value=form.get(k);
  if(typeof value!=="string"||!value)continue;
  if(k==="grade"||k==="age"||routeOptions[k])facts[k]=Number(value);
  else if(value==="yes"||value==="no")facts[k]=value==="yes";
 }
 for(const k of fields.dates){
  const d=form.get(k);
  if(typeof d==="string"&&d)dates[k]=d;
 }
 for(const r of fields.local)local[r.id]=form.has("local."+r.id);
 return {facts,dates,local};
}

export type Source={
 jurisdiction:string;source_id:string;version:number;title:string;url:string;kind:string;scope_note:string;
 status:"reference"|"watch"|"retired";review_state:string;review_due:string;researched_on:string;
 operation:"flag"|"checked"|null;effective_from:string|null;effective_to:string|null;amendment:string|null;
};
export type Region={name:string;country:string;code:string;kind:string;available:boolean};
export type Change="map"|"clear"|"checked"|"flag";
export type Directory={
 regions:Region[];seq:number;mapped:string|null;
 changes:{seq:number;operation:Change;recorded_at:string;jurisdiction:string|null;source_id:string|null;version:number|null}[];
};
export function availableRevision(profiles:Profile[],code:string){
 return profiles.findIndex(p=>p.profile===code&&p.valid_from<=p.today&&(!p.valid_until||p.today<=p.valid_until));
}
export function sourceActions(source:Source):Change[]{
 const actions:Change[]=[];
 if(source.status==="reference"&&["unchecked","flagged"].includes(source.review_state))actions.push("checked");
 if(source.operation!=="flag")actions.push("flag");
 return actions;
}
export function visibleRules(v:Preview){
 if(v.profile!=="US-NY")return v.items;
 // Group the grade alternatives in the display. Preserve the full snapshot.
 const rows=v.items.filter(r=>r.module!=="hours");
 const hours=v.items.filter(r=>r.module==="hours"&&r.status!=="outside");
 if(hours.length===1)return [...rows,...hours];
 const first=v.items.find(r=>r.module==="hours");
 return first?[...rows,{...first,label:"Annual instructional hours",status:"review",missing:[],
  reason:"Choose a grade from 1 to 12 to see the applicable hours."}]:rows;
}
