// Component checks use fictional records and no external services.
import packed from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
import {createRoot} from "react-dom/client";
import Demo from "./app/learning-preview/Demo";
import {individual,validDay} from "./app/components/clean/learning-studio/model";
import {saveUnifiedLearningCapture} from "./lib/clean/evidence/unifiedCapture";
import {listCleanEvidenceEntries} from "./lib/clean/evidence/client";
import {progress,readHelp,helpNodes} from "./app/components/clean/learning-studio/progress";
import {encodePathwayContextNodeIds,parsePathwayContextFromNodeIds} from "./lib/clean/evidence/curriculumContext";
window.interventions=()=>{
 const check=(...args)=>progress(args.map(([date,level,goal="g"],i)=>({date,id:String(i),level,goal})),"g","2026-12-22");
 const first=["2026-11-25","model"],last=["2026-12-22","cue"],solo=["2026-12-22","solo"];
 const nodes=encodePathwayContextNodeIds(helpNodes("g","cue"),{subjectKey:"maths",pathwayStepId:"g",stepTitle:"Check"});
 return [
  check(first,last).review,!!check(last,last).review,!!check(first,last,solo).review,
  !!check(["2026-11-24","cue"],last).review,!!check(first,["2026-12-23","cue"]).review,
  !!check(["2026-12-20","model","other"],last).review,check(first,solo).pace,
  check(["2026-12-20","solo"],solo).pace,readHelp("g",nodes),!!readHelp("other",nodes),
  !!readHelp("g",[...nodes,...helpNodes("g","model")]),parsePathwayContextFromNodeIds(nodes)?.pathwayStepId
 ];
};
window.verifyLinks=async()=>{
 const result=[];
 for(const [ids,count,report] of [[["a"],1,true],[["a"],1,false],[[],0,true],[["a"],2,true],[["a","z"],2,true],[["a"],1,null],[["a"],null,true]]){
  window.fixture=(table)=>({
   select(fields,options){if(table==="evidence_entries")this.data=[{id:"e",family_id:"f",learner_id:"a",observed_on:"2026-01-01",what_happened:"Shared",include_in_portfolio:true,include_in_report:report}];
    else {this.data=ids.map(learner_id=>({evidence_entry_id:"e",learner_id}));if(options?.count==="exact")this.count=count}
    return this},
   eq(){return this},in(){return this},order(){return this}
  });
  const [row]=await listCleanEvidenceEntries("f");
  result.push(individual(row,"f","a"));
 }
 return result;
};
import {week,comparison} from "./app/components/clean/learning-studio/week";
import FamilyWeek from "./app/components/clean/learning-studio/FamilyWeek";
window.boundaries=()=>{
 const today="2026-12-22";
 const plan={id:"id",started:"2026-12-01",goal:"g",measure:"correct",total:10,due:"2026-12-29",checks:[]};
 const previous={...plan,started:"2026-11-01",checks:[{date:"2026-11-05",score:5}],id:"prior",outcome:"Complete"};
 const compare=(change)=>!!comparison(plan,[{...previous,...change}]).before;
 const evidence={goals:[{id:"g",subject:"English",judgement:"Secure"}],samples:["18","19"].map(id=>({date:"2026-12-"+id,id,goal:"g",level:"cue"}))};
 const bucket=week({evidence,cycles:[plan,{...plan,due:"2026-12-28"},{...plan,due:"2026-12-20"},previous]},today);
 return [week({evidence:null,cycles:[{...plan,started:today}]},today).checks.length,bucket.reviews.length,bucket.checks.length,bucket.support,bucket.priority.mixed,bucket.strengths.length,compare({}),compare({goal:"other"}),compare({total:6}),compare({measure:"different"}),week({evidence:null,cycles:null},today).support];
};
window.check=async()=>{
 const x={verifiedIndividual:true,participantLearnerCount:1,participantLearnerIds:["a"],familyId:"f",learnerId:"a",includeInPortfolio:true,observedOn:"2026-01-01",whatHappened:"Shared"};
 const draft={...x,activityDate:x.observedOn,includeInReport:false,sourceType:"my-pathways",availableLearners:[{id:"a",familyId:"f"}],learnerContext:{familyId:"f",sourceFamilyId:"f",selectedLearnerId:"a",sourceLearnerId:"a"}};
 let writes=0;
 const options={createEntry:async(familyId,input)=>{writes++;return {...input,familyId}}};
 const {entry}=await saveUnifiedLearningCapture(draft,options);
 let blocked=false;
 try{await saveUnifiedLearningCapture({...draft,learnerContext:{...draft.learnerContext,sourceFamilyId:"other"}},options)}catch{blocked=true}
 return [individual({...x,...entry},"f","a"),entry.includeInReport,writes,blocked,validDay("2026-02-30"),
 ...[{familyId:"b"},{learnerId:"z"},{participantLearnerCount:2},{participantLearnerIds:["a","z"]},{includeInPortfolio:false}].map(p=>individual({...x,...p},"f","a"))];
};
const root=createRoot(document.querySelector("#root"));
window.partial=()=>root.render(<main><FamilyWeek people={[{id:"x",name:"Example"}]} load={async()=>{throw Error()}} open={()=>{}}/></main>);
root.render(<Demo/>); `},bundle:true,alias:{"@":process.cwd()},jsx:"automatic",write:false,outdir:"unused",define:{"process.env.NODE_ENV":'"production"'},
plugins:[{name:'isolated',setup(b){
 b.onResolve({filter:/\/(supabaseClient|family\/client|coachRefresh|familyEvidence|freeGuardrails|pathways\/pathwayStepState)$/},args=>({path:args.path,namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:'export const supabase={from:t=>window.fixture(t)},getCurrentCleanUserId=()=>null,normalizeCleanErrorMessage=()=>null,requestCoachStateRefresh=()=>{},removeFamilyEvidenceFiles=()=>{},summarizeFamilyEvidenceAttachments=()=>[],normalizePlatformGuardrailMessage=()=>null,normalizeProgressJudgementValue=()=>null'}));
}}]});
const browser=await chromium.launch({args:packed.args,executablePath:await packed.executablePath()});
try{
 const page=await browser.newPage({viewport:{width:320,height:760}});page.setDefaultTimeout(3000);
 await page.clock.setFixedTime(new Date("2026-12-22T06:00:00Z"));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route("https://fixture.test/",route=>route.fulfill({contentType:"text/html",body:'<!doctype html><html lang="en"><title>MyLearna test</title><body><div id="root"></div></body></html>'}));await page.goto("https://fixture.test/");
 await page.addStyleTag({content:"body{margin:0}*{box-sizing:border-box}main{padding:10px;--ml-heading:#17204b;--ml-action:#2149ab;--ml-tint:#edf3ff;--ml-accent:#204aad}"});
 for(const f of bundle.outputFiles)if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});else await page.addScriptTag({content:f.text});
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const scan=async()=>{const issues=await page.evaluate(async()=>(await window.axe.run(document.querySelector("main"))).violations.filter(v=>["critical","serious"].includes(v.impact)).map(v=>[v.id,v.nodes.map(n=>n.target)]));assert.deepEqual(issues,[])};
 const click=name=>page.getByRole("button",{name,exact:true}).click();
 const fit=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByText("Why this step?").waitFor();
 assert.deepEqual(await page.evaluate(()=>window.check()),[true,false,1,true,false,false,false,false,false,false]);
 assert.deepEqual(await page.evaluate(()=>window.verifyLinks()),[true,true,false,false,false,false,false]);
 await scan();await fit();
 assert.deepEqual(await page.evaluate(()=>window.interventions()),[true,false,false,false,false,false,1,2,"cue",false,false,"g"]);
 assert.deepEqual(await page.evaluate(()=>window.boundaries()),[0,2,1,false,true,0,true,false,false,false,false]);
 await click("View family dashboard");
 const dashboard=page.getByRole("region",{name:"Family learning dashboard"});
 await click("Support · 1");
 assert(!/Avery/.test(await dashboard.innerText()));
 assert((await dashboard.innerText()).includes("Morgan"));
 await click("Review due · 1");
 await dashboard.getByText(/Compare intervention cycles/).click();
 assert((await dashboard.innerText()).includes("Previous cycle from 2026-11-01"));
 assert(!/With a model|Chose a reason|Repeat with a different reader/.test(await dashboard.innerText()));
 await scan();await fit();
 await click("Review Give reasons for a request");
 await page.getByText(/Target reached on latest check/).waitFor();
 await click("View family dashboard");
 await click("Open goal for Morgan");
 await page.getByText("Review the sticking point").waitFor();
 await click("View family dashboard");
 await click("Open goal for Avery");
 await page.getByText("Another teaching idea").click();
 await page.evaluate(()=>{window.LanguageModel={availability:async()=>"downloadable",create:async()=>{window.attempted=true}}});
 await click("Draft an activity");
 await page.getByText(/drafting is unavailable/).waitFor();
 assert(!await page.evaluate(()=>window.attempted));
 await page.evaluate(()=>{window.LanguageModel={availability:async()=>"available",create:async()=>({
   prompt:async input=>{window.promptText=input;return "Draw four equal boxes."},destroy:()=>window.released=true
 })}});
 await click("Draft an activity");
 await page.getByText("Draw four equal boxes.").waitFor();
 const prompt=await page.evaluate(()=>window.promptText);
 assert(!/Morgan|Avery|Harvest|basket|Portfolio-only|tomatoes|demo-/.test(prompt));
 assert(prompt.includes("Find a quarter")&&await page.evaluate(()=>window.released));
 await scan();await fit();
 await page.getByLabel("Communication choice").check();
 await click("3 · Learning story");
 await page.getByText(/4 of 6 selected/).waitFor();
 assert(await page.getByLabel(/Practice note/).isDisabled());
 await page.getByLabel("From",{exact:true}).fill("2026-01-15");
 await page.getByText(/1 of 1 selected/).waitFor();
 await page.getByLabel("From",{exact:true}).fill("2026-01-01");
 await page.getByText("Compare first and latest work").click();
 const selected=await page.getByRole("region",{name:"Selected evidence overview"}).innerText();
 assert(selected.includes("Sharing apples")&&selected.includes("Harvest")&&!selected.includes("Practice note"));
 await page.getByText("Compare first and latest work").click();
 await page.getByLabel(/Family reflection/).fill("Check for transfer.");
 await click("Preview parent report");
 await scan();await fit();
 const result=page.waitForEvent("download");
 await click("Download text report");
 const report=require("node:fs").readFileSync(await (await result).path(),"utf8");
 for(const phrase of ["Sharing apples","Harvest","Communication choice","Check for transfer."])assert(report.includes(phrase));
 assert(!/Portfolio-only|Folding paper|Morgan|Draw four equal boxes/.test(report));
 assert(!report.includes("Help recorded in"));
 await page.getByLabel(/Include help summary/).check();
 await click("Preview parent report");
 assert((await page.locator("article").innerText()).includes("Help recorded in 3 of 4"));
 await page.getByLabel(/Harvest/).uncheck();
 assert(!await page.getByLabel(/Include help summary/).isChecked());
 await click("Restore automatic selection");
 await page.getByLabel(/Family reflection/).fill("Edited");
 assert.equal(await page.getByText("Download text report").count(),0);
 await click("2 · Observe");
 await scan();await fit();
 await page.evaluate(()=>{window.SpeechRecognition=undefined});
 await click("Dictate observation");await page.getByText(/unavailable/).waitFor();
 const draft=page.getByLabel(/What did Avery/);
 await draft.fill("Keep this");
 await page.evaluate(()=>{window.SpeechRecognition=class{
  processLocally=false;
  start(){window.last=this;this.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:"Discard this"}}]})}
  abort(){}
 }});
 await click("Dictate observation");
 assert(await page.getByRole("button",{name:"Add fictional observation"}).isDisabled());
 await click("Cancel listening");
 assert.equal(await draft.inputValue(),"Keep this");
 await click("Dictate observation");
 await page.evaluate(()=>window.last.onerror());
 assert.equal(await draft.inputValue(),"Keep this");
 await draft.fill("");
 await page.evaluate(()=>{window.SpeechRecognition=class{
  processLocally=false;
  start(){if(!this.processLocally)throw Error();this.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:"Dictated draft"}}]});this.onend()}
  abort(){}
 }});
 await click("Dictate observation");
 const field=page.getByLabel(/What did Avery/);
 assert.equal(await field.inputValue(),"Dictated draft");
 await field.fill("Reviewed draft");
 const opt=page.getByLabel(/Include this/);
 assert(!await opt.isChecked());await opt.check();
 await click("Add fictional observation");
 await page.getByText(/Added to this fictional/).waitFor();
 await click("Review learning story");
 await page.getByText(/4 of 7 selected/).waitFor();
 await click("Preview parent report");
 assert((await page.locator("article").innerText()).includes("Reviewed draft"));
 await page.setViewportSize({width:1280,height:900});
 await page.getByLabel("Fictional learner").selectOption("Morgan");
 await page.getByText("Review the sticking point").waitFor();
 await click("2 · Observe");
 await page.getByLabel(/Help given/).selectOption("solo");
 await page.getByLabel(/What did Morgan/).fill("Independent practice example");
 await click("Add fictional observation");
 await page.getByText(/Added to this fictional/).waitFor();
 await click("1 · Plan");
 await page.getByText("Check independence again").waitFor();
 await click("Use suggested approach");
 assert.equal(await page.getByLabel(/How will you practise/).inputValue(),"1");
 await click("3 · Learning story");await click("Preview parent report");
 assert(!(await page.locator("article").innerText()).includes("Independent practice example"));
 assert(!/Avery|Reviewed draft|Edited|Communication choice/.test(await page.locator("article").innerText()));
 await scan();await fit();assert.deepEqual(errors,[]);
 await page.setViewportSize({width:320,height:800});
 await click("4 · Individual plan");
 const fill=async(name,value)=>page.getByLabel(name,{exact:true}).fill(value);
 await fill("What counts as a correct response?","Independent reason for a request");
 await click("1 · Plan");
 await click("4 · Individual plan");
 assert.equal(await page.getByLabel("What counts as a correct response?").inputValue(),"Independent reason for a request");
 await fill("Baseline date","2026-12-10");
 await fill("Review date","2026-12-22");
 await fill("Baseline correct","3");
 await fill("Target correct","2");
 await click("Start intervention cycle");
 await page.getByText(/above baseline/).waitFor();
 await fill("Target correct","8");
 await scan();await fit();
 await click("Start intervention cycle");
 await page.getByText(/Awaiting a follow-up/).waitFor();
 await click("1 · Plan");
 await page.getByRole("button",{name:/Review today/}).click();
 await fill("Check date","2026-12-19");
 await fill("Correct out of 10","6");
 await click("Save follow-up");
 await page.getByText(/3 more correct/).waitFor();
 await fill("Correct out of 10","8");
 await click("Save follow-up");
 await page.getByText(/Target reached on latest check/).waitFor();
 await scan();await fit();
 await page.evaluate(()=>{
  const append=document.body.appendChild.bind(document.body);
  document.body.appendChild=node=>{
   const result=append(node);
   if(node.tagName==="IFRAME")node.contentWindow.print=()=>{window.printed=node.contentDocument.body.innerText;node.contentWindow.onafterprint()};
   return result;
  };
 });
 await click("Print plan and progress");
 const copy=await page.evaluate(()=>window.printed);
 assert(copy.includes("Morgan")&&copy.includes("5 more correct")&&!/Avery|Reviewed draft|Independent practice example/.test(copy));
 await page.getByText("Review and close cycle").click();
 await page.getByLabel("Decision").selectOption("Complete");
 await fill("What changed and what comes next?","Try a different audience");
 await click("Save review and close");
 await page.getByText(/Try a different audience/).waitFor();
 await page.getByLabel("Fictional learner").selectOption("Avery");
 await click("4 · Individual plan");
 await page.getByRole("heading",{name:/New plan/}).waitFor();
 assert(!/Try a different audience/.test(await page.locator("body").innerText()));
 await page.getByLabel("Fictional learner").selectOption("Morgan");
 await click("4 · Individual plan");
 await page.getByLabel("Plans for Morgan").selectOption({index:1});
 await page.getByText(/Try a different audience/).waitFor();
 await page.evaluate(()=>window.partial());
 await click("View family dashboard");
 await page.getByText(/Counts are incomplete/).waitFor();
 await scan();await fit();
 assert.deepEqual(errors,[]);
 console.log("5.2.4 passed • overview, support and review filters, conflicting evidence, private cycle comparison, learner handoff, partial failure, ILP • capture guard, draft isolation, simulated dictation, report eligibility and export, layout and axe");
}finally{await browser.close()}
