"use client";
import {scOptions,independentRoutes,completionRoutes,frameworkRoutes} from "../rules";
import {useEffect,useState} from "react";
import type {ReviewAction} from "../workspace";
import type {Baseline} from "../configuration";
import {factNames,type Rule} from "../rules";
import s from "./review.module.css";
import c from "./harmonisation.module.css";

type Row=Rule&{topic:string;profile:string;status:string;reason:string;opens:string|null;due:string|null;missing:string[]};
type Region={code:string;name:string;topic:string;summary:string;confidence:string;health:string;url:string};
type Report={preview:true;enforceable:false;local:Baseline|null;rows:Row[];regions:Region[];
 profiles:{code:string;revision:number;day:string;sources:{title:string;state:string;url:string;version:number}[]}[];
 benchmarks:{topic:string;unit:string;maximum:number;contributors:Record<string,number>}[];
 alerts:{originId:string;destinationId:string;origin:string;destination:string;originLabel:string;destinationLabel:string;kind:string;topic:string}[]};
const topics:Record<string,string>={records:"Learning records",weekly:"Weekly instruction",notices:"Notices and responses",timing:"Planning advice",privacy:"Record access",entry:"Registration and notice",withdrawal:"School withdrawal",
 renewal:"Renewal windows",planning:"Program planning",provision:"Educational provision",curriculum:"Curriculum coverage",
 hours:"Instruction time",reports:"Progress reporting",assessment:"Assessment",review:"Program review",
 coordination:"Staff coordination",templates:"Reporting templates",unclassified:"Needs classification"};
const statuses:Record<string,string>={safeguard:"Protected",required:"Mandatory",optional:"Family choice",local:"Staff option on",
 disabled:"Staff option off",review:"Check facts",in_window:"Window open",upcoming:"Upcoming",blocked:"Prohibited"};
const labels:Record<string,string>={required:"Mandatory",safeguard:"Safeguard",prohibited:"Prohibited",local:"Discretionary",optional:"Optional"};
const completion=["US-AL", "US-CA", "US-CT", "US-KS", "US-MS", "US-MT", "US-NV", "US-NM", "US-SD", "US-TN", "US-VT", "US-DC"];
const completionFacts=["ct_withdraw", "ct_covered", "ks_new", "ms_late", "mt_request", "nm_first", "vt_evidence", "dc_review"];
const independent=["US-AK", "US-AZ", "US-ID", "US-IL", "US-IN", "US-IA", "US-MI", "US-MO", "US-NJ", "US-OK", "US-UT", "US-WY"];
const independentFacts=["ak_independent", "in_transfer", "in_high", "in_request", "ia_request", "ia_midyear", "mi_nonpublic", "mo_under16", "mo_withdraw", "ut_first", "wy_esa"];
const notification=["US-AR", "US-CO", "US-DE", "US-GA", "US-HI", "US-KY", "US-LA", "US-MD", "US-NE", "US-ND", "US-OH", "US-WI"];
const notificationFacts=["us_move", "ar_late", "hi_change", "la_bese", "md_local", "md_change", "ne_late", "nd_exception", "oh_withdraw", "wi_late", "ga_test"];
const notificationDates=["us_year", "us_start", "us_residence", "us_receipt", "us_exit", "us_term", "us_approval","change_date"];
const assessment=["US-FL", "US-NC", "US-SC", "US-VA", "US-WA", "US-OR", "US-MN", "US-ME", "US-NH", "US-WV"];
const assessmentFacts=["fl_notice", "fl_end", "nc_request", "va_scope", "va_probation", "wa_transfer", "wa_progress", "or_standard", "or_activity", "or_request", "mn_scope", "mn_low", "nh_trigger", "wv_notice", "wv_low", "wv_repeat"];
const oversight=["US-MA","US-NY","US-PA","US-RI"];
const usFacts=["ma_evaluation", "ri_home_test", "ri_online", "pa_idea", "ny_deficiency", "ny_probation"];
const uk=["special_school","attendance_order","sc_withdrawal","welsh_roll","welsh_placement","welsh_aln","ni_on_roll","ni_statement"];
const frameworkFacts=["vic_start","vic_request","tas_prior", "tas_teen", "tas_part", "tas_visit", "tas_monitor", "tas_request", "tas_y10", "qld_move", "vic_orders", "vic_exemption", "vic_change", "vic_more"];
const frameworkDates=["vic_year","vic_received","qld_decision","qld_anniversary","qld_notice", "qld_address", "vic_stop", "tas_year"];
const australia=["nsw_prior","act_request","wa_leaver","wa_new_year","nt_request","nt_change","nt_senior"];
const dates=["registration","departure","school_year","request"];
const questions=["continuing","selected","approved_exemption"];
function Cell({rows}:{rows:Row[]}){
 if(!rows.length)return <span className={c.muted}>No matching rule</span>;
 if(rows.length>1&&rows.every(x=>x.topic==="hours"&&x.status==="review"))
  return <p>Confirm grade and full-year status. Grade bands are alternatives.</p>;
 return <>{rows.map(r=><details key={r.id}>
  <summary><strong data-status={r.status}>{statuses[r.status]??r.status}</strong> {r.label}</summary>
  <p>{labels[r.mode]} · {r.owner}{r.handling?" · "+r.handling:""}</p>
  <p>{r.reason}</p>
  {!!r.missing.length&&<p>Confirm · {r.missing.map(v=>factNames[v]??v).join(", ")}</p>}
  {!r.opens&&r.due&&<p>Due by {r.due}</p>}
  {r.opens&&<p>{r.opens} – {r.due}</p>}
  {r.choices&&<p>{r.choices.join(" · ")}</p>}
  <small>{r.basis}</small>
 </details>)}</>;
}
export function Harmonisation({action,navigate}:{action:ReviewAction;navigate:(key:string)=>void}){
 const [data,set]=useState<Report>(),[busy,wait]=useState(true),[error,warn]=useState("");
 const [region,restrict]=useState("");
 const [scope,save]=useState<string[]>([]),[mode,filter]=useState(""),[dirty,mark]=useState(false);
 useEffect(()=>{
  let live=true;
  action("harmonise",{data:{}}).then(r=>{if(live&&!r.error&&r.data)set(r.data as Report)})
   .catch(()=>{}).finally(()=>{if(live)wait(false)});
  return ()=>{live=false};
 },[action]);
 async function run(form:FormData){
  const facts:Record<string,number|boolean>={};
  for(const name of [...questions,...frameworkFacts,...completionFacts,...independentFacts,...notificationFacts,...assessmentFacts,...usFacts,...uk,...australia])if(form.get(name))facts[name]=form.get(name)==="yes";
  if(form.get("grade"))facts.grade=Number(form.get("grade"));
  if(form.get("sc_route"))facts.sc_route=Number(form.get("sc_route"));
  for(const k of Object.keys({...independentRoutes,...completionRoutes,...frameworkRoutes}))if(form.get(k))facts[k]=Number(form.get(k));
  const profiles=form.get("region")==="four"?["AU-TAS","AU-QLD","AU-VIC","US-TX"]:form.get("region")==="completion"?completion:form.get("region")==="independent"?independent:form.get("region")==="notification"?notification:form.get("region")==="assessment"?assessment:form.get("region")==="oversight"?oversight:form.get("region")?(data?.regions.filter(r=>r.code.startsWith(String(form.get("region"))+"-")).map(r=>r.code)??[]):[...new Set(["primary","secondary"].map(k=>String(form.get(k)??"")).filter(Boolean))];
  wait(true);warn("");
  try{
   const response=await action("harmonise",{data:{profiles,facts,...Object.fromEntries([...frameworkDates,...notificationDates,...dates].filter(k=>form.get(k)).map(k=>[k,form.get(k)])),fullYear:form.has("fullYear"),...(form.get("expiry")?{expiry:form.get("expiry")}:{})}});
   if(response.error||!response.data)throw Error();
   set(response.data as Report);save(profiles);filter("");mark(false);
  }catch{warn("Unable to verify this scenario. Check access, dates and facts, then retry.");mark(true)}
  finally{wait(false)}
 }
 if(!data)return <section className={s.card}><p role="status">{busy?"Reading rule packs…":"Baseline unavailable. Reopen the panel to retry."}</p></section>;
 const {local,regions,profiles,rows,benchmarks,alerts}=data;
 const codes=scope.length?scope:profiles.map(p=>p.code);
 const columns=codes.map(key=>regions.find(r=>r.code===key)).filter((x):x is Region=>!!x);
 const visible=rows.filter(r=>!mode||r.mode===mode);
 const available=(code:string)=>profiles.some(p=>p.code===code);
 return <div className={s.stack}>
  <section className={s.card}>
   <small>Product planning · Preview only</small>
   <h2>Universal compliance baseline</h2>
   <p>Compare {profiles.length} rule packs and {regions.length} research briefs. The matrix shows the capabilities MyLearna needs across the selected profiles. Each family keeps its own authority’s scope.</p>
   <p><strong>{local?local.profile+" · configuration #"+local.version:"No authority framework mapped"}</strong> · Scenario facts are temporary. No notices, tasks or case decisions are created.</p>
   <form onChange={()=>mark(true)} onSubmit={e=>{e.preventDefault();void run(new FormData(e.currentTarget))}}>
    <fieldset disabled={busy} className={c.grid}>
     <legend>Choose a regional group, one or two jurisdictions, or leave blank for all rule packs</legend>
     <label>Comparison group<select name="region" value={region} onChange={e=>restrict(e.target.value)}>
      <option value="">Individual selection or all profiles</option>
      <option value="AU">All Australian states and territories</option>
      <option value="four">Tasmania, Queensland, Victoria and Texas</option>
      <option value="completion">US · School pathways and filing events (11 states and DC)</option>
      <option value="independent">US · Independent education (12 states)</option>
      <option value="notification">US · Notification and attendance (12 states)</option>
      <option value="assessment">US · Assessment and reporting (10 states)</option>
      <option value="oversight">US · Massachusetts, New York, Pennsylvania and Rhode Island</option>
      <option value="GB">All four UK nations</option>
     </select></label>
     {["primary","secondary"].map((k,i)=><label key={k}>{i?"Compare with":"Jurisdiction"}<select name={k} disabled={!!region}>
      <option value="">No selection</option>{regions.map(r=><option key={r.code} value={r.code}>{r.name} · {available(r.code)?"Preview":"Brief only"}</option>)}
     </select></label>)}
     <label>Grade<select name="grade"><option value="">Unknown</option>{Array.from({length:12},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
     <label>Program expiry<input type="date" name="expiry" min="1100-01-01" max="9900-12-31"/></label>
     {questions.map(k=><label key={k}>{factNames[k]}<select name={k}>
      <option value="">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select></label>)}
     <label className={s.check}><input type="checkbox" name="fullYear"/>Full year of provision</label>
    </fieldset>
    <details><summary>US school pathways and filing events · 11 states and DC</summary>
     <p>Select the school arrangement or filing event. Set the grade for independent Tennessee testing. Use the dates below for calendar deadlines. Check business days with the local office.</p>
     <fieldset className={c.grid} disabled={busy}>
      {Object.entries(completionRoutes).map(([k,options])=><label key={k}>{factNames[k]}<select name={k}>
       <option value="">Unknown</option>{options.map((name,i)=><option key={name} value={i+1}>{name}</option>)}</select></label>)}
      {completionFacts.map(k=><label key={k}>{factNames[k]}<select name={k}><option value="">Unknown</option>
       <option value="yes">Yes</option><option value="no">No</option></select></label>)}
     </fieldset>
    </details>
    <details><summary>US independent education and voluntary registration</summary>
     <p>Choose the applicable route. Use the notice dates below for Arizona, Iowa and Utah. A voluntary filing creates no obligation in this preview.</p>
     <fieldset className={c.grid} disabled={busy}>
      {Object.entries(independentRoutes).map(([k,options])=><label key={k}>{factNames[k]}<select name={k}>
       <option value="">Unknown</option>{options.map((name,i)=><option key={name} value={i+1}>{name}</option>)}</select></label>)}
      {independentFacts.map(k=><label key={k}>{factNames[k]}<select name={k}><option value="">Unknown</option>
       <option value="yes">Yes</option><option value="no">No</option></select></label>)}
     </fieldset>
    </details>
    <details><summary>US notices, moves and annual filings</summary>
     <p>Set grade and continuing status above. Use the calendar year in which a filing is due. Check each move against the receiving district’s rules. School days require a local calendar.</p>
     <fieldset className={c.grid} disabled={busy}>
      {notificationFacts.map(k=><label key={k}>{factNames[k]}<select name={k}><option value="">Unknown</option>
       <option value="yes">Yes</option><option value="no">No</option></select></label>)}
      {notificationDates.map(k=><label key={k}>{factNames[k]}<input type="date" name={k} min="1100-01-01" max="9900-12-31"/></label>)}
     </fieldset>
    </details>
    <details><summary>US assessment and reporting circumstances</summary>
     <p>Set grade above for Oregon and West Virginia. Use the continuing program question for Maine. Check local dates before scheduling.</p>
     <fieldset className={c.grid} disabled={busy}>
      <label>{factNames.sc_route}<select name="sc_route"><option value="">Unknown</option>
       {scOptions.map((name,i)=><option key={name} value={i+1}>{name}</option>)}</select></label>
      {assessmentFacts.map(k=><label key={k}>{factNames[k]}<select name={k}><option value="">Unknown</option>
       <option value="yes">Yes</option><option value="no">No</option></select></label>)}
     </fieldset>
    </details>
    <details><summary>United States approval, testing and review</summary>
     <p>Set the grade above for Pennsylvania testing and New York hours. Confirm district calendars and individual plan dates before scheduling any filings.</p>
     <fieldset className={c.grid} disabled={busy}>
      {usFacts.map(k=><label key={k}>{factNames[k]}<select name={k}><option value="">Unknown</option>
       <option value="yes">Yes</option><option value="no">No</option></select></label>)}
     </fieldset>
    </details>
    <details><summary>United Kingdom withdrawal and support</summary>
     <p>Check commencement and local regulations before applying new registration or consent duties in England and Wales. These previews do not activate them.</p>
     <fieldset className={c.grid} disabled={busy}>
      {uk.map(k=><label key={k}>{factNames[k]}<select name={k}><option value="">Unknown</option>
       <option value="yes">Yes</option><option value="no">No</option></select></label>)}
     </fieldset>
    </details>
    <details><summary>Tasmania, Queensland, Victoria and Texas</summary>
     <p>Set continuing status and expiry above for a Tasmanian renewal. Choose the Queensland stage independently. For a Victorian review, also set selection and exemption status for one area at a time.</p>
     <fieldset className={c.grid} disabled={busy}>
      {Object.entries(frameworkRoutes).map(([k,options])=><label key={k}>{factNames[k]}<select name={k}>
       <option value="">Unknown</option>{options.map((name,i)=><option key={name} value={i+1}>{name}</option>)}</select></label>)}
      {frameworkFacts.map(k=><label key={k}>{factNames[k]}<select name={k}><option value="">Unknown</option>
       <option value="yes">Yes</option><option value="no">No</option></select></label>)}
      {frameworkDates.map(k=><label key={k}>{factNames[k]}<input type="date" name={k} min="1100-01-01" max="9900-12-31"/></label>)}
     </fieldset>
    </details>
    <details><summary>Australian application and reporting circumstances</summary>
     <fieldset className={c.grid} disabled={busy}>
      {australia.map(k=><label key={k}>{factNames[k]}<select name={k}><option value="">Unknown</option>
       <option value="yes">Yes</option><option value="no">No</option></select></label>)}
      {dates.map(k=><label key={k}>{factNames[k]}<input type="date" name={k} min="1100-01-01" max="9900-12-31"/></label>)}
     </fieldset>
    </details>
    <button className={s.primary} disabled={busy}>Compare requirements</button>
   </form>
   <p role="status">{busy?"Comparing…":error||(dirty?"Run the comparison to apply these facts.":"Current comparison · "+codes.join(" · "))}</p>
  </section>
  {!dirty&&!busy&&<>
   {!!scope.length&&scope.length<=2&&<div className={c.grid}>{columns.map(x=><section className={s.card} key={x.code}>
    <h2>{x.name}</h2><small>{x.confidence} · Monitor {x.health}</small>
    <p>{x.summary}</p>{!available(x.code)&&<p><strong>Research only.</strong> Excluded from numeric benchmarks and rule checks.</p>}
    <a href={x.url} target="_blank" rel="noreferrer">Open official reference</a>
   </section>)}</div>}
   <section className={s.card}>
    <h2>Capacity benchmark</h2>
    <p>Use the highest comparable figure for planning. Never add competing requirements or use another jurisdiction’s figure as a family target. Source checks and local exceptions still apply.</p>
    {local?.settings["staff.skip_benchmark"]?<p>Omitted by authority configuration.</p>:
     benchmarks.length?<div className={c.grid}>{benchmarks.map(b=><div className={c.metric} key={b.topic}>
      <strong>{b.maximum}</strong> {b.unit}
      <p>{Object.entries(b.contributors).map(([k,v])=>k+" · "+v).join(" / ")}</p>
      <small>{Object.keys(b.contributors).length===1?"Single profile only":"Highest of the contributing profiles"}</small>
     </div>)}</div>:<p>No comparable figures. Check the selected packs, full-year status and grade.</p>}
    <h3>Conflicts and transfer limits</h3>
    {!alerts.length&&<p>No transfer conflicts detected among the evaluated rules. Unresolved facts and research gaps still need review.</p>}
    {alerts.map(x=><p key={[x.origin,x.originId,x.destination,x.destinationId].join("/")}><strong>{x.origin} → {x.destination} · {x.kind}</strong><br/>
     {x.originLabel}. {x.kind==="blocked transfer"?"Do not impose this related request":"Keep this optional"} in {x.destination} — {x.destinationLabel}.</p>)}
   </section>
   <section className={s.card}>
    <div className={s.title}><h2>Requirement matrix</h2><label>Rule type<select value={mode} onChange={e=>filter(e.target.value)}>
     <option value="">All types</option>{Object.entries(labels).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label></div>
    <p>Open a rule for its basis and conditions. An empty cell indicates a gap in this comparison. It cannot establish that a legal duty is absent.</p>
    {visible.length?<div className={c.scroll} tabIndex={0} role="region" aria-label="Requirement matrix">
     <table><thead><tr><th scope="col">Capability</th>{columns.map(x=><th key={x.code} scope="col">{x.name}{x.code===local?.profile?" · Local":""}</th>)}</tr></thead>
      <tbody>{Object.entries(topics).filter(([k])=>visible.some(r=>r.topic===k)).map(([key,label])=>
       <tr key={key}><th scope="row">{label}</th>{columns.map(x=><td key={x.code}>
        {available(x.code)?<Cell rows={visible.filter(r=>r.profile===x.code&&r.topic===key)}/>:"Brief only"}
       </td>)}</tr>)}</tbody></table>
    </div>:<p>No evaluated rules in this selection.</p>}
    {profiles.filter(p=>codes.includes(p.code)).map(p=><details key={p.code}>
     <summary>{p.code} · v{p.revision} · {p.day} · Source register</summary>
     {p.sources.map(x=><p key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.title}</a> · v{x.version} · {x.state}</p>)}
    </details>)}
   </section>
   {!local?.settings["staff.skip_reuse"]&&<section className={s.card}>
    <h2>Evidence reuse</h2>
    <p>Families can link a dated work sample to multiple learning areas or supporting purposes in their own evidence map. Count the sample once. Confirm the reporting period, exemptions and accepted form of evidence before relying on it.</p>
   </section>}
  </>}
  <section className={s.card}>
   <h2>Authority options</h2>
   <p>Only internal controls can be changed through independent approval. Family choices, mandatory rules, prohibitions and safeguards remain locked.</p>
   {local&&Object.entries(local.options).map(([key,label])=><p key={key}>{label} · {local.settings[key]?"On":"Off"}</p>)}
   <div className={s.actions}>
    <button className={s.secondary} onClick={()=>navigate(local?"configuration":"assurance")}>{local?"Manage local options":"Open authority mapping"}</button>
    <button className={s.secondary} onClick={()=>navigate("knowledge")}>Legislative library</button>
   </div>
  </section>
 </div>;
}
