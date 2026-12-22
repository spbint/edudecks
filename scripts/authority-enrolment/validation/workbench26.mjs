import packaged from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
const out=process.argv[2];
const bundle=await build({stdin:{contents:`import {createRoot} from 'react-dom/client';
 import {EvidenceWorkbench} from './app/authority-service/review/EvidenceWorkbench';
 import rows from './app/authority-service/evidence-preview/publications.json';
 createRoot(document.querySelector('main')).render(<EvidenceWorkbench preview={rows}/>);`,
 resolveDir:process.cwd(),loader:'tsx'},bundle:true,jsx:'automatic',write:false,outdir:'unused',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
const part=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
writeFileSync(out,`<!doctype html><html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';connect-src 'none';base-uri 'none';form-action 'none'"><title>MyLearna Governance · Evidence workbench</title><style>body{margin:0;background:#edf3f7;padding:clamp(8px,4vw,40px)}main{max-width:1130px;margin:auto}${part('.css')}</style><main></main><script>${part('.js').replace(/<\/script/gi,'<\\/script')}</script></html>`);
const b=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args});
try{
 const p=await b.newPage({acceptDownloads:true}),errors=[];p.setDefaultTimeout(4500);
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(out).href);
 for(const width of [390,1440]){
  await p.setViewportSize({width,height:820});
  for(const [i,n] of [19,2,3,3,0,123,5,1].entries()){
   await p.getByLabel('Queue').selectOption(String(i));
   assert.equal(await p.locator('[role=group] button').count(),n);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  }
 }
 await p.getByLabel('Queue').selectOption('6');await p.getByText('Secondary HTTPS · matched',{exact:true}).waitFor();
 assert.match(await p.getByText('Windows verification job ↗',{exact:true}).getAttribute('href'),/50986583469\/job\/157406914543/);
 await p.getByLabel("Jurisdiction").selectOption("US-NY");
 await p.getByText("Secondary HTTPS · different",{exact:true}).waitFor();
 assert.match(await p.getByText("22 December comparison",{exact:true}).getAttribute("href"),/50986402521$/);
 await p.getByLabel('Queue').selectOption('7');await p.getByLabel('Jurisdiction').selectOption('US-WI');
 await p.locator('textarea').fill('Draft A');
 await p.getByLabel('Proposed publication URL').fill('javascript:alert(1)');await p.getByText('Save revision').click();
 assert.match(await p.innerText('[role=status]'),/HTTPS/);
 await p.getByLabel('Proposed publication URL').fill('https://docs.legis.wisconsin.gov/statutes/statutes/118.pdf');
 await p.getByText('Save revision').click();
 await p.locator('textarea').fill('Draft B');await p.getByText('Save revision').click();await p.getByText('Undo revision').click();
 assert.equal(await p.locator('textarea').inputValue(),'Draft A');
 const wait=p.waitForEvent('download');await p.getByText('Export drafts').click();const f=await (await wait).path();
 const data=JSON.parse(readFileSync(f,'utf8'));assert.equal(data.records[0].id,'LAW-US-WI');
 await p.reload();await p.setInputFiles('input[type=file]',f);await p.getByText(/1 imported/).waitFor();
 assert.equal(await p.locator('textarea').inputValue(),'Draft A');
 await p.setInputFiles('input[type=file]',f);await p.getByText(/Import refused/).waitFor();
 await p.reload();data.records[0].version=9;await p.setInputFiles('input[type=file]',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await p.getByText(/Import refused/).waitFor();assert.deepEqual(errors,[]);console.log('PASS preview mobile, desktop, all queues, URL handling, revision, undo, export/import and conflicts');
}finally{await b.close()}
