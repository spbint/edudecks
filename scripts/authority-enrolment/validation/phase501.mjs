import packed from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const compile=(contents,platform='browser')=>build({stdin:{contents,resolveDir:process.cwd(),loader:'tsx'},alias:{'@':process.cwd()},platform,bundle:true,jsx:'automatic',write:false,outdir:'unused',define:{'process.env.NODE_ENV':'"production"'}});
const mod=await compile(`import {getMediaStorageUsagePresentation as display,MEDIA_TIER_CATALOG as options} from './lib/clean/entitlements/mediaTierCatalog';
import {FREE_FAMILY_MEDIA_ALLOWANCE_BYTES as free,wouldExceedFreePortfolioStorageAllowance as exceeds} from './lib/clean/entitlements/freeGuardrails';
globalThis.quota={display,options,free,exceeds};`,'node');
Function(mod.outputFiles[0].text)();
const {display,options,free,exceeds}=globalThis.quota;
assert.equal(free,5242880);assert.equal(options.length,4);
for(const n of [free,...options.map(t=>t.quotaBytes)]){
 assert.equal(display(n,n-2,1).percentUsed,99);assert.equal(display(n,n-2,2).warningState,'full');assert.equal(display(n,n+1,0).warningState,'full');
 assert.equal(exceeds({remainingBytes:1},1),false);assert.equal(exceeds({remainingBytes:1},2),true)
}
console.log('PASS free and four media limits, reservations and rounding');
const b=await chromium.launch({args:packed.args,executablePath:await packed.executablePath()});
try{
const p=await b.newPage();p.setDefaultTimeout(3000);
const ui=await compile(`import {createRoot} from 'react-dom/client';import Casework from './app/authority-service/tasmania/Casework';
const items=['Alpha','Beta'].map(id=>({id,label:id,authority:'Test',role:'family'}));
window.rev=1;window.writes=0;
const run=async (id,action)=>{if(window.deny)return {error:'42501'};if(action==='list')return {data:{items}};if(action==='family:read')return {data:{stamp:null,values:null}};if(action!=='read')window.writes++;
return {data:{id,role:'family',revision:window.rev,version:1,history:[],actions:['apply']}}};
createRoot(document.body).render(<Casework initial={items} run={run}/>);`);
await p.setContent('<body></body>');await p.addScriptTag({content:ui.outputFiles.find(x=>x.path.endsWith('.js')).text});
const click=name=>p.getByRole('button',{name}).first().click();
const hide=async()=>{await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden});await p.getByText(/Refresh the queue and reopen your case/).waitFor();assert.equal(await p.locator('textarea').count(),0);await click('Refresh queue')};
await click('Alpha');await click('Submit application');const input=p.locator('textarea').last();
await input.fill('fictional example');await p.getByRole('checkbox').check();await hide();await click('Alpha');await p.getByText(/Unsubmitted text restored/).waitFor();assert.equal(await input.inputValue(),'fictional example');assert.equal(await p.getByRole('checkbox').isChecked(),false);
await hide();await p.evaluate(()=>window.rev++);await click('Alpha');await click('Submit application');assert.equal(await input.inputValue(),'');
await input.fill('one case only');await hide();await click('Beta');await click('Submit application');assert.equal(await input.inputValue(),'');
await input.fill('access test');await hide();await p.evaluate(()=>window.deny=true);await click('Beta');await p.getByText(/Access or connection changed/).waitFor();await p.evaluate(()=>window.deny=false);await click('Refresh queue');await click('Beta');await click('Submit application');assert.equal(await input.inputValue(),'');assert.equal(await p.evaluate(()=>window.writes),0);
console.log('PASS tab interruption, fresh read, consent reset, changed revision, other case, denied access and no writes');
}finally{await b.close()}
