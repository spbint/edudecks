import packed from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const ui=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
import {createRoot} from "react-dom/client";
import {EvidenceMap} from "./app/authority-service/review/EvidenceMap";
import {Messages} from "./app/authority-service/review/Messages";
import {Registrations} from "./app/authority-service/review/Registration";
const root=createRoot(document.body);
let revision=0;
window.sent=0;
const action=async (op,args)=>{
 if(op==="portfolio-draft"){
   window.saved={stamp:"one",body:args.body,savedAt:"2026-12-22T03:00:00Z"};
   return {data:window.saved}
 }
 if(op==="share-map"){
   if(args.stamp!=="one"||!args.confirm)throw Error();
   window.sent++;return {data:{version:2}}
 }
 return {data:{linked:true,review:{role:"guardian",learner:"Test",authority:"Example",id:"x",state:"waiting",version:1,
 events:[{version:1,action:"request",data:{focus:"Maths",prompt:"Share work\\n\\nEvidence checklist · 1 example · Parent reflection · Learner reflection"}}]},
 today:"2026-12-22",guide:null,prior:[],token:{},entries:[{title:"Garden",body:"Measured beans",observed_on:"2026-12-01",id:"a",updated_at:window.changed?"v2":"v1"}],draft:window.saved}}
};
window.reopen=()=>root.render(<EvidenceMap action={action} key={++revision} id="x"/>);
const row={id:"x",name:"Test",authority:"Example",version:0};
const caseAction=async(op,args)=>{
 if(args.command==="list")return {data:{role:"guardian",items:[row],today:"2026-12-22"}};
 if(args.command!=="read")window.sent++;
 return {data:{role:"guardian",reference:"x",history:[],today:"2026-12-22"}}
};
window.inbox=()=>root.render(<Messages action={caseAction} staff={false} initialId="x" correction={2}/>);
window.apply=()=>root.render(<Registrations visible action={caseAction} initialId="x"/>);
window.reopen();`},bundle:true,jsx:"automatic",write:false,outdir:"unused",define:{"process.env.NODE_ENV":'"production"'},
plugins:[{name:"fixture",setup(b){
 b.onResolve({filter:/review-backend$/},()=>({path:"fixture",namespace:"test"}));
 b.onLoad({filter:/.*/,namespace:"test"},()=>({contents:"export const liveBackend=false"}))
}}]});
const b=await chromium.launch({args:packed.args,executablePath:await packed.executablePath()});
try{
 const p=await b.newPage({viewport:{width:320,height:800}});p.setDefaultTimeout(3500);
 p.on("pageerror",console.error);
 await p.route("https://fixture.test/",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
 await p.goto("https://fixture.test/");
 await p.addStyleTag({content:"*{box-sizing:border-box}body{margin:0}"});
 for(const f of ui.outputFiles)if(f.path.endsWith(".css"))await p.addStyleTag({content:f.text});else await p.addScriptTag({content:f.text});
 const click=t=>p.getByText(t,{exact:true}).first().click();
 await click("Add to draft");
 const field=name=>p.locator("textarea[name="+name+"]");
 for(const name of ["statement","parentNote","studentNote"])await field(name).fill(name+" test");
 await p.locator("input[name=labels]").check();
 await click("Save private draft");
 await p.getByText("Private draft saved.",{exact:false}).waitFor();
 assert.deepEqual(await p.evaluate(()=>Object.keys(saved.body).sort()),["chosen","parentNote","statement","studentNote"]);
 await p.evaluate(()=>{window.changed=true;window.reopen()});
 await p.getByText("Saved selection needs review").waitFor();
 assert.equal(await p.locator("textarea").count(),0);
 await p.evaluate(()=>{window.changed=false;window.reopen()});
 for(const name of ["statement","parentNote","studentNote"])assert.equal(await field(name).inputValue(),name+" test");
 assert.equal(await p.locator("input[name=labels]").isChecked(),false);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=320));
 await click("Preview portfolio");
 await click("Share selected evidence");
 assert.equal(await p.evaluate(()=>window.sent),0);
 await p.getByLabel(/I approve sharing/).check();
 await click("Share selected evidence");
 await p.getByText("Portfolio received · Revision 2").waitFor();
 assert.equal(await p.evaluate(()=>window.sent),1);
 console.log("PASS private restore, stale source, 320px, explicit consent and receipt");
 await p.evaluate(()=>window.inbox());
 await click("Write correction for revision 2");
 await p.locator("textarea").fill("Please check the date.");
 await click("Preview");
 await p.getByText("Correction requested for revision 2. Please check the date.",{exact:true}).waitFor();
 await p.getByText("Send to case officer").waitFor();
 await p.evaluate(()=>window.apply());
 await click("Apply for registration");
 await field("message").fill("Count seeds weekly.");
 await click("Preview application for Test");
 await p.locator("details p").filter({hasText:"Count seeds weekly."}).waitFor();
 assert.equal(await p.evaluate(()=>window.sent),1);
 console.log("PASS correction and application previews without transmission");
}finally{await b.close()}
