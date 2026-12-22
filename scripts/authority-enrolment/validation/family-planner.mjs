import packaged from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
const out=process.argv[2]||'/tmp/family-test.html';
const bundle=await build({stdin:{contents:`import {createRoot} from 'react-dom/client';
 import Demo from './app/authority-service/planner-preview/Demo';
 createRoot(document.querySelector('main')).render(<Demo day="2026-12-31"/>);`,
 resolveDir:process.cwd(),loader:'tsx'},bundle:true,jsx:'automatic',write:false,outdir:'unused',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
const part=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
writeFileSync(out,`<!doctype html><html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';connect-src 'none';base-uri 'none';form-action 'none'"><title>Family planner</title><style>body{margin:0;background:#edf3f7;padding:clamp(8px,4vw,40px)}main{max-width:1130px;margin:auto}${part('.css')}</style><main></main><script>${part('.js').replace(/<\/script/gi,'<\\/script')}</script></html>`);
const b=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args});
try{
 const p=await b.newPage({acceptDownloads:true}),errors=[];p.setDefaultTimeout(4500);
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(out).href);
 for(const width of [390,1440]){
  await p.setViewportSize({width,height:850});
  await p.getByText('What needs attention?').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 }
 const click=label=>p.getByRole('button',{name:label}).click();
 await click(/Next 7 days/);
 await p.getByText(/2 Jan 2027/).waitFor();
 await click(/Submit evidence/);
 await p.getByText(/Avery → Evidence record/).waitFor();
 await click(/Respond to the authority/);
 await p.getByText(/Morgan → Registration/).waitFor();
 await p.getByLabel('Show actions for').selectOption('demo-002');
 assert.equal(await p.getByText(/Submit evidence/).count(),0);
 const download=p.waitForEvent("download");
 await click(/Download calendar \(1\)/);
 const file=readFileSync(await (await download).path(),"utf8");
 assert.match(file,/DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
 assert.doesNotMatch(file,/Morgan|Avery|Harbour|demo-00/);
 assert.equal(file.match(/BEGIN:VEVENT/g).length,1);
 await click(/No date/);
 assert.ok(await p.getByRole("button",{name:/Download calendar/}).isDisabled());
 await click(/Overdue/);
 await p.getByText("No actions in this view.").waitFor();
 await p.getByLabel('Show actions for').selectOption("");
 await click(/Reply to the officer/);
 await p.getByText(/Avery → Messages/).waitFor();
 await click(/Later/);await click(/Review renewal/);
 await p.getByText(/Avery → Registration/).waitFor();
 assert.deepEqual(errors,[]);
 console.log("PASS responsive family planner, all time ranges, learner scope, navigation targets and private calendar across New Year");
}finally{await b.close()}
