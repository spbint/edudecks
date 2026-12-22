import packaged from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
const out=process.argv[2]||'/tmp/timeline-test.html';
const bundle=await build({stdin:{contents:`import {createRoot} from 'react-dom/client';
 import Demo from './app/authority-service/portfolio-preview/Demo';
 createRoot(document.querySelector('main')).render(<Demo/>);`,
 resolveDir:process.cwd(),loader:'tsx'},bundle:true,jsx:'automatic',write:false,outdir:'unused',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
const part=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
writeFileSync(out,`<!doctype html><html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';connect-src 'none';base-uri 'none';form-action 'none'"><title>Learning timeline</title><style>body{margin:0;background:#edf3f7;padding:clamp(8px,4vw,40px)}main{max-width:1130px;margin:auto}${part('.css')}</style><main></main><script>${part('.js').replace(/<\/script/gi,'<\\/script')}</script></html>`);
const b=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args});
try{
 const p=await b.newPage({acceptDownloads:true}),errors=[];p.setDefaultTimeout(4500);
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(out).href);
 for(const width of [390,1440]){
  await p.setViewportSize({width,height:850});
  await p.getByText('Evidence timeline').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 }
 const select=(name,value)=>p.getByRole("combobox",{name,exact:true}).selectOption(value);
 await select("Learning area","Mathematics");
 await p.getByText("2 of 7 samples").waitFor();
 await p.getByLabel("Compare Sharing the harvest").check();
 await p.getByLabel("Compare Counting in groups").check();
 await p.getByText("Compare observations").waitFor();
 assert.deepEqual(await p.locator("article h3").allTextContents(),["Counting in groups","Sharing the harvest"]);
 await p.getByText("Reset filters").click();
 assert.ok(await p.getByLabel("Compare Tracking germination").isDisabled());
 await p.getByText("Clear comparison").click();
 await select("Month","2026-09");
 assert.equal(await p.getByText("Add to draft").count(),0);
 await p.getByText("Outside the requested dates").waitFor();
 await p.getByText("Reset filters").click();
 await p.getByLabel("Search observations").fill("seed tray");
 await p.getByText("Already submitted in this review").waitFor();
 await p.getByText("Reset filters").click();
 for(let i=0;i<4;i++)await p.getByText("Add to draft",{exact:true}).first().click();
 await p.getByText("Draft full").waitFor();
 await select("Draft status","selected");
 await p.getByText("4 of 7 samples").waitFor();
 await p.getByText("Remove",{exact:true}).first().click();
 await p.getByText("3 of 7 samples").waitFor();
 await p.reload();await p.getByText("Private draft (0)").waitFor();
 assert.deepEqual(errors,[]);console.log("PASS responsive timeline, search, filters, chronological comparison, exclusions, four-item limit, removal and reload");
}finally{await b.close()}
