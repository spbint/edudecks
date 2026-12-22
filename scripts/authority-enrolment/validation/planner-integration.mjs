import packaged from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
const out=process.argv[2]||'/tmp/family-test.html';
const bundle=await build({stdin:{contents:`import {createRoot} from 'react-dom/client';
 import {FamilyDashboard} from './app/authority-service/review/FamilyDashboard';
 const item=(id,name,state)=>({file:{id,name,authority:'Fictional',phase:'open',version:1,pending:null,outcome:'approve'},evidence:{state,due:'2027-01-02'},replies:[],unacknowledged:0,guide:null});
 const data={today:'2026-12-31',checked:'2026-12-31T00:00:00Z',items:[item("a","Avery","done"),item("b","Morgan","waiting")],role:"guardian"};
 createRoot(document.querySelector('main')).render(<FamilyDashboard selected="a" select={()=>{}} action={async(op)=>{if(op!=="family")throw Error();return {data:window.revoked?{...data,role:"officer"}:data,error:null}}} navigate={(to,id)=>window.target=[to,id]}/>);`,
 resolveDir:process.cwd(),loader:'tsx'},bundle:true,jsx:'automatic',write:false,outdir:'unused',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
const part=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
writeFileSync(out,`<!doctype html><html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';connect-src 'none';base-uri 'none';form-action 'none'"><title>Family planner</title><style>body{margin:0;background:#edf3f7;padding:clamp(8px,4vw,40px)}main{max-width:1130px;margin:auto}${part('.css')}</style><main></main><script>${part('.js').replace(/<\/script/gi,'<\\/script')}</script></html>`);
const b=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args});
try{
 const p=await b.newPage({acceptDownloads:true}),errors=[];p.setDefaultTimeout(4500);
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(out).href);
 const panel=p.getByRole('region',{name:"Family planner"});
 await panel.getByRole("button",{name:/Choose portfolio evidence for Morgan/}).click();
 assert.deepEqual(await p.evaluate(()=>window.target),["mapping","b"]);
 await panel.getByText("Submit evidence").click();
 assert.deepEqual(await p.evaluate(()=>window.target),["queue","b"]);
 await p.evaluate(()=>window.revoked=true);
 await p.getByRole("button",{name:"Refresh",exact:true}).click();
 await p.getByText(/Could not verify access/).waitFor();
 assert.equal(await panel.count(),0);
 assert.deepEqual(errors,[]);console.log("PASS dashboard routes sibling evidence by ID and clears planner on access failure");
}finally{await b.close()}
