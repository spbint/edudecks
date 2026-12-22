import packed from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const compile=(contents,platform='browser')=>build({stdin:{contents,resolveDir:process.cwd(),loader:'tsx'},alias:{'@':process.cwd()},platform,bundle:true,jsx:'automatic',write:false,outdir:'unused',define:{'process.env.NODE_ENV':'"production"'}});
const b=await chromium.launch({args:packed.args,executablePath:await packed.executablePath()});
try{
const p=await b.newPage();p.setDefaultTimeout(3000);
const ui=await compile(`import {createRoot} from 'react-dom/client';import Casework from './app/authority-service/tasmania/Casework';
const items=['Alpha','Beta'].map(id=>({id,label:id,authority:'Test',role:'family'}));
window.rev=1;window.writes=0;
const run=async (id,action,rev,fields)=>{if(window.deny)return {error:'42501'};if(action==='list')return {data:{items}};if(action.startsWith('family:'))return window.draftService(action,fields);if(action!=='read')window.writes++;
return {data:{id,role:'family',revision:window.rev,version:1,history:[],actions:['apply']}}};
createRoot(document.body).render(<Casework initial={items} run={run}/>);`);
let saved=null,seq=0;
async function mount(page){
 await page.exposeFunction('draftService',(action,input)=>{
  const {operation,stamp,...values}=input;
  if(action==='family:read')return {data:saved??{stamp:null}};
  if(stamp!==(saved?.stamp??''))return {error:'PT409'};
  if(action==='family:discard'){saved=null;return {data:{discarded:true}}}
  assert.equal(action,'family:save');assert.equal(operation,'apply');
  saved={stamp:String(++seq),savedAt:new Date().toISOString(),values};return {data:saved};
 });
 await page.setContent('<body></body>');
 for(const f of ui.outputFiles)if(f.path.endsWith('.css'))await page.addStyleTag({content:f.text});else await page.addScriptTag({content:f.text});
 await page.getByRole('button',{name:/Alpha/}).click();
}
await p.setViewportSize({width:320,height:750});
await mount(p);
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click();
await click(p,'Submit application');
await p.locator('textarea').last().fill('first draft');await p.getByRole('checkbox').check();await click(p,'Save private draft');
await p.getByText(/Draft saved privately/).waitFor();
assert.equal(await p.getByRole('checkbox').isChecked(),false);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
assert.deepEqual(Object.keys(saved.values).sort(),['background','educators','period','program']);
const second=await b.newPage();second.setDefaultTimeout(3000);
await mount(second);await second.getByText(/Saved draft reopened/).waitFor();
assert.equal(await second.locator('textarea').last().inputValue(),'first draft');
await second.locator('textarea').last().fill('second version');await click(second,'Save private draft');await second.getByText(/Draft saved privately/).waitFor();
await p.locator('textarea').last().fill('stale edit');await click(p,'Save private draft');await p.getByText(/Nothing was overwritten/).waitFor();
assert.equal(saved.values.program,'second version');
second.once('dialog',d=>d.accept());await click(second,'Discard draft');await second.getByText('Draft discarded.').waitFor();
assert.equal(saved,null);assert.equal(await second.locator('textarea').last().inputValue(),'');
console.log('PASS 320px, partial save, resumed second browser, consent reset, stale writer and discard');
}finally{await b.close()}
