// Component checks use fictional records and no external services.
import packed from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
import {createRoot} from "react-dom/client";
import {StorageComparison} from "./app/pricing/StorageComparison";
import {FamilyPlanner} from "./app/authority-service/review/FamilyPlanner";
import {Surveillance} from "./app/authority-service/review/Surveillance";
import {reportConsistent,executiveCSV} from "./app/authority-service/reporting";
import Picker from "./app/authority-service/WorkspacePicker";
import MFA from "./app/authority-service/office/staff-mfa";
import Cases from "./app/authority-service/tasmania/Casework";
const root=createRoot(document.querySelector('main'));
window.price=()=>root.render(<StorageComparison/>);
window.auth=()=>root.render(<MFA/>);
window.home=()=>root.render(<Picker authorities={[]} role="Guardian" userId="fixture"/>);
window.planner=gone=>root.render(<FamilyPlanner data={{role:"guardian",today:"2026-12-22",items:gone?[]:[{file:{id:"abc",name:"Avery",authority:"Example",phase:"open"},evidence:{state:"new"},replies:[],unacknowledged:0}]}}/>);
const sources=["changed","failed","unchanged",null,"unchanged"].map((outcome,i)=>({jurisdiction:"TEST",source_id:"ref"+i,title:"Source "+i,url:"https://example.test",version:1,outcome,stale:i===4}));
window.watch=()=>root.render(<Surveillance action={async()=>({data:{sources,signals:[],recovery:[],region:null}})}/>);
const totals={kind:"all",label:"Example",current_count:1,files:1,late:0,overdue:0,first30:1,next30:0,final30:0,filed:1,ready:1,soon:0,initial:0,renewals:1,waiting:0,responses:0,expired:0,conditional:0};
window.report=()=>[reportConsistent({rows:[totals],trend:[]}),reportConsistent({rows:[{...totals,filed:2}],trend:[]}),reportConsistent({rows:[totals,totals],trend:[]}),executiveCSV("Example",{today:"2026-12-22",rows:[totals,{...totals,kind:"officer",label:"Private staff"}],trend:[]}).includes("Private staff")];
const item={id:"test",label:"Case A",authority:"Example",role:"registrar",version:1};
window.writes=[];
window.pilot=()=>root.render(<Cases initial={[item]} run={async(id,op,rev,body)=>{
 if(op==="read")return {data:{...item,actions:["refer"],revision:2,history:[]}};
 if(op!=="list")window.writes.push(body);
 return {data:{items:[item]}}
}}/>);
window.price();`},bundle:true,alias:{"@":process.cwd()},jsx:"automatic",write:false,outdir:"unused",define:{"process.env.NODE_ENV":'"production"'},
plugins:[{name:'isolated',setup(b){
 b.onResolve({filter:/\/(supabaseClient|form-ready)$/},args=>({path:args.path,namespace:"fixture"}));
 b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:'export const useAuthorityFormReady=()=>true,supabase={auth:{mfa:{listFactors:async()=>({data:{totp:[{id:"1"},{id:"2"}]}}),challengeAndVerify:async()=>({error:true})}}}'}));
}}]});
const browser=await chromium.launch({args:packed.args,executablePath:await packed.executablePath()});
try{
 const page=await browser.newPage({viewport:{width:320,height:760}});page.setDefaultTimeout(3000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<!doctype html><html lang="en"><title>MyLearna test</title><body><main></main></body></html>');
 await page.addStyleTag({content:"body{margin:0}*{box-sizing:border-box}main{padding:10px;--ml-heading:#17204b;--ml-action:#2149ab;--ml-tint:#edf3ff;--ml-accent:#204aad}"});
 for(const f of bundle.outputFiles)if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});else await page.addScriptTag({content:f.text});
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const scan=async()=>{const issues=await page.evaluate(async()=>(await window.axe.run(document.querySelector("main"))).violations.filter(v=>["critical","serious"].includes(v.impact)).map(v=>[v.id,v.nodes.map(n=>n.target)]));assert.deepEqual(issues,[])};
 const text=t=>page.getByText(t,{exact:true});
 await page.getByText(/Compare storage/).press('Enter');
 for(const [n,expected] of [[5,'free family'],[5.1,'100 MB'],[101,'250 MB'],[501,'1 GB'],[1025,'exceeds']]){
  await page.getByRole("spinbutton").fill(String(n));
  assert.ok((await page.getByRole('status').innerText()).includes(expected));
 }
 for(const currency of ['GBP','USD','AUD'])await page.getByRole('combobox').selectOption(currency);
 await scan();
 assert.deepEqual(await page.evaluate(()=>window.report()),[true,false,false,false]);
 await page.evaluate(()=>window.home());
 await text('Homeschool portfolio').waitFor();await scan();
 await page.evaluate(()=>window.auth());
 const code=page.locator('#staff-authenticator-code');await code.fill('123456');
 await page.getByRole('combobox').selectOption('2');assert.equal(await code.inputValue(),'');
 await code.fill('111111');await text('Verify and open register').click();
 await page.getByText(/That code could not/).waitFor();
 assert.equal(await code.inputValue(),'');await page.getByText(/Lost access/).press("Enter");await scan();
 await page.evaluate(()=>window.planner(false));
 await page.getByLabel("Show actions for").selectOption("abc");
 await page.evaluate(()=>window.planner(true));
 await page.getByText(/no longer available/).waitFor();
 await page.evaluate(()=>window.watch());
 await text('1 / 5').waitFor();
 await page.getByLabel('Check result').selectOption('changed');
 await text('Source 0').waitFor();assert.equal(await text('Source 1').count(),0);
 await page.evaluate(()=>window.pilot());
 await text('Case A').click();await text('Refer to THEAC').click();
 const field=page.locator('textarea');await field.fill('PRIVATE NOTE');
 await text('Preview shared text').click();await page.getByRole('checkbox').check();
 await field.fill('Review program goals');
 assert.equal(await page.getByRole('checkbox').count(),0);
 assert.deepEqual(await page.evaluate(()=>window.writes),[]);
 await text('Preview shared text').click();await page.getByRole('checkbox').check();
 await text('Confirm and save').click();
 assert.deepEqual(await page.evaluate(()=>window.writes),[{request:"Review program goals"}]);
 assert.deepEqual(errors,[]);
 console.log("PASS pricing, report guards, account switching, MFA failure, planner access changes, source categories, referral preview and targeted axe checks");
}finally{await browser.close()}
