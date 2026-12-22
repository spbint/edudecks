// Component checks only. Run registrar-browser.mjs --operations504 separately for real Auth/RPC tests.
import packed from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const ui=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
import {createRoot} from "react-dom/client";
import {Management,Planning} from "./app/authority-service/review/Operations";
import {Registrations} from "./app/authority-service/review/Registration";
const root=createRoot(document.body);
const learner={name:"Test",authority:"Example",id:"x",version:1,outcome:"approve",expiry:"2027-09-01"};
const event={seq:1,learner:"Test",authority_name:"Example",occurred:"2026-12-22T02:00:00Z",capacity:"guardian",message:"Measure weekly."};
const action=async(op,args)=>{
 if(args.command==="list")return {data:{role:"guardian",items:[learner],today:"2026-12-22"}};
 if(args.command!=="read")throw Error();
 return {data:{role:"guardian",reference:"x",history:[{...event,action:window.kind}]}};
};
window.docs=kind=>{window.kind=kind;root.render(<Registrations key={kind} visible initialId="x" action={action}/>)};
window.owner="a";
window.rpc=async(op,args)=>{
 if(op==="authority_reassign_enrolment"){
   if(!window.stale)window.owner=args.p_new_officer_id;
   return {data:{assignment_revision:args.p_expected_revision+1}}
 }
 return {data:{staff:["a","b"].map(id=>({id,name:id,eligible:true})),cases:[{...learner,state:"ready",officer:window.owner,version:window.owner==="a"?1:2}]}};
};
window.manage=()=>root.render(<Management authority={{id:"office",name:"Test",is_registrar:true}}/>);
window.mail=()=>root.render(<Planning id="x" reviewAction={async()=>({data:{templates:[],plans:[],mail:[{revision:1,kind:"submit",status:"Check delivery"}]}})}/>);
window.docs("apply");`},bundle:true,jsx:"automatic",write:false,outdir:"unused",define:{"process.env.NODE_ENV":'"production"'},
plugins:[{name:"fixtures",setup(b){
 b.onResolve({filter:/\/(Audit|Pairing|framework|supabaseClient)$/},args=>({path:args.path,namespace:"test"}));
 b.onLoad({filter:/.*/,namespace:"test"},()=>({contents:"export const Audit=()=>null, Registrar=()=>null,requestDefaults=()=>null,supabase={rpc:(...args)=>window.rpc(...args)}"}));
}}]});
const browser=await chromium.launch({args:packed.args,executablePath:await packed.executablePath()});
try{
 const page=await browser.newPage({viewport:{width:320,height:800}});page.setDefaultTimeout(3500);
 page.on("pageerror",console.error);page.on("dialog",d=>d.accept());
 await page.setContent("<body></body>");
 for(const f of ui.outputFiles)if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});else await page.addScriptTag({content:f.text});
 const click=t=>page.getByText(t,{exact:true}).click();
 for(const kind of ["apply","renew"]){
  if(kind==="renew")await page.evaluate(()=>window.docs("renew"));
  await click("View submission receipt · #1");
  const dialog=page.getByRole("dialog",{name:"Submission receipt"});
  await dialog.getByText("Measure weekly.",{exact:true}).waitFor();
  assert.equal(await dialog.locator("h1").innerText(),kind==="apply"?"Application submitted":"Renewal requested");
  assert.ok(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth));
  await page.emulateMedia({media:"print"});
  assert.equal(await page.getByText("Print or save PDF").isVisible(),false);
  await page.emulateMedia({media:"screen"});await click("Close");
 }
 await click("Apply for renewal");
 await click("Planning prompts for your renewal");
 await page.getByText(/Which goals did you meet/).waitFor();
 await page.evaluate(()=>window.manage());
 await click("View officer workloads");
 await page.locator("select").selectOption("b");await click("Reassign");
 await page.getByText(/Handover verified/).waitFor();
 await page.evaluate(()=>{window.stale=true});
 await page.locator("select").selectOption("a");await click("Reassign");
 await page.getByText(/Handover could not be confirmed/).waitFor();
 assert.equal(await page.getByText(/Handover verified/).count(),0);
 await page.evaluate(()=>window.mail());await click("Review plans and email status");await click("Email status");
 await page.getByRole("alert").filter({hasText:"Automatic retries"}).waitFor();
 console.log("PASS receipts, 320px, print isolation, renewal, roster confirmation, stale refresh and exhausted delivery guidance");
}finally{await browser.close()}
