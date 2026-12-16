import {createServer} from "vite";
import {chromium,webkit} from "playwright-core";
import binary from "@sparticuz/chromium";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const base=fileURLToPath(new URL('.',import.meta.url));
const root=fileURLToPath(new URL('../../../',import.meta.url)).replace(/\/$/,'');
export async function browserCheck(offices,rpc){
 const server=await createServer({root,configFile:false,envDir:false,define:{"process.env.NEXT_PUBLIC_SUPABASE_URL":JSON.stringify("https://127.0.0.1:54321")},publicDir:false,
  optimizeDeps:{entries:['scripts/authority-enrolment/validation/ui.jsx']},
  resolve:{alias:{'@/lib/supabaseClient':base+'bridge.js','@':root}},
  server:{host:'127.0.0.1',port:4198,hmr:false}});
 let browser;
 try{
  await server.listen();
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  browser=process.argv.includes("--webkit")?await webkit.launch():await chromium.launch({headless:true,executablePath:await binary.executablePath(),args:['--disable-dev-shm-usage']});
  console.log("Engine",browser.browserType().name(),browser.version());
  for(const x of offices){
  const tabs={};
  for(const width of [390,1366]){
   const officer=width===1366;
   const user=officer?x.successor:x.guardian;
   const page=await browser.newPage({viewport:{width,height:844},acceptDownloads:true});
   page.setDefaultTimeout(12000);
   page.on("pageerror",e=>console.error('Browser error',e.message.slice(0,120)));
   await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.origin!==origin)return r.abort();
    if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style><div id="root"></div><script type="module" src="/scripts/authority-enrolment/validation/ui.jsx"></script>'});
    if(['/branding/open-turn.png','/branding/mylearna-wordmark.png'].includes(url.pathname))return r.fulfill({path:root+'/public'+url.pathname});
    return r.continue();
   });
   await page.exposeFunction('fixtureRpc',async(name,args)=>{
    assert.ok(['authority_review_write','authority_review_bundle','authority_review_read','authority_review_files','authority_review_queue','authority_review_connection','authority_review_learners'].includes(name),name);
    try{return {data:await rpc(user,name.slice(10),args)}}catch(e){return {error:{code:e.code}}}
   });
   await page.addInitScript(({uid,officer})=>{
    window.actor={uid,officer};
    window.drawn=[];
    const draw=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(...args){window.drawn.push(args[0]);return draw.apply(this,args)};
   },{uid:user.uid,officer});
   await page.goto(origin+'/#case='+x.eid);
   const button=page.getByRole('button',{name:'Download completed reviews (PDF)'});
   await button.waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const downloading=page.waitForEvent('download');
   await button.click();
   const pdf=await downloading;
   const bytes=readFileSync(await pdf.path());
   assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
   assert.ok(bytes.length>10000);
   const lines=await page.evaluate(()=>window.drawn.join(''));
   for(const token of [x.tag+' response',x.tag+' review finding',x.tag==='north'?'Evidence sufficient':'Discuss at next visit',...Object.values(x.detail.record.seals)])assert.ok(lines.includes(token),token);
   assert.ok(!lines.includes('PRIVATE JOURNAL')&&!lines.includes(x.tag==='north'?'south':'north'));
   console.log('PASS review screen and PDF',x.tag,officer?'officer':'guardian',width,bytes.length);
   tabs[officer?'staff':'family']=page;
  }
  const {staff,family}=tabs;
  const click=(p,name)=>p.getByRole("button",{name,exact:true}).click();
  const field=(p,n)=>p.locator('[name="'+n+'"]');
  await click(staff,'Start another review');
  await field(staff,'due').fill(new Date(Date.now()+864000000).toISOString().slice(0,10));
  await field(staff,'prompt').fill('Show a second grouping example');
  await field(staff,'number').selectOption('1');
  await field(staff,'parent').check();
  await field(staff,'student').check();
  await click(staff,'Request evidence');
  await staff.getByText(/Review officer · Revision 6/).waitFor();
  await family.reload();
  for(const [key,value] of Object.entries({statement:'Next cycle',title:'New observation',body:'Grouped 20 items',observed_on:new Date().toISOString().slice(0,10),parentNote:'Counted in pairs',studentNote:'I checked each group'})){
    await field(family,key).fill(value);
  }
  await click(family,'Preview submission');
  await field(family,'confirm').check();
  await click(family,'Submit evidence');
  await family.getByText(/Authorised guardian · Revision 7/).waitFor();
  await staff.reload();
  await click(staff,'Record outcome');
  await field(staff,'finding').selectOption('sufficient');
  await field(staff,'reason').fill('Second cycle complete');
  await field(staff,'confirm').check();
  await click(staff,'Save outcome');
  await staff.getByText(/Review officer · Revision 8/).waitFor();
  await family.reload();
  await family.getByText(/Authorised guardian · Revision 8/).waitFor();
  const download=family.waitForEvent('download');
  await click(family,'Download completed reviews (PDF)');
  const final=await download;
  assert.equal(final.suggestedFilename(),'MyLearna-review-8.pdf');
  const text=await family.evaluate(()=>window.drawn.join(''));
  for(const word of [x.tag+' response','Counted in pairs','I checked each group','Second cycle complete'])assert.ok(text.includes(word),word);
  assert.ok(!text.includes("PRIVATE JOURNAL"));
  console.log('PASS second cycle via browser with both reflections, reload and cumulative PDF',x.tag);
  await staff.close();await family.close();
  }
 }finally{await browser?.close();await server.close()}
}
