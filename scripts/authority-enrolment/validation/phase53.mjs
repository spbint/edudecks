// Component checks use fictional records and no external services.
import packed from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
import {createRoot} from "react-dom/client";
import Demo from "./app/learning-preview/Demo";
import StudioLink from "./app/components/clean/learning-studio/StudioLink";
import {resolveStudio,studioHref} from "./app/components/clean/learning-studio/navigation";
const root=createRoot(document.querySelector("#root"));
window.route=q=>root.render(<Demo key={q} query={q}/>);
window.links=()=>root.render(<main><StudioLink view="week"/><StudioLink view="observe" learner="Morgan" goal="letter"/><StudioLink view="story" learner="Avery"/><StudioLink view="ilp" learner="Morgan"/><StudioLink view="plan" learner="Avery"/><StudioLink view="observe" learner=""/></main>);
window.roundTrip=()=>{
 const id="maths:level 1/a&b+1";
 const result=resolveStudio(new URL(studioHref("observe","Avery",id),location.origin).searchParams,["Avery"],x=>x===id);
 return result.goal===id;
};
window.links();`},bundle:true,alias:{"@":process.cwd()},jsx:"automatic",write:false,outdir:"unused",define:{"process.env.NODE_ENV":'"production"'}});
const browser=await chromium.launch({args:packed.args,executablePath:await packed.executablePath()});
try{
 const page=await browser.newPage({viewport:{width:320,height:760}});page.setDefaultTimeout(3000);
 await page.clock.setFixedTime(new Date("2026-12-22T06:00:00Z"));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route("https://fixture.test/",route=>route.fulfill({contentType:"text/html",body:'<!doctype html><html lang="en"><title>MyLearna test</title><body><div id="root"></div></body></html>'}));await page.goto("https://fixture.test/");
 await page.addStyleTag({content:"body{margin:0}*{box-sizing:border-box}main{padding:10px;--ml-heading:#17204b;--ml-action:#2149ab;--ml-tint:#edf3ff;--ml-accent:#204aad}"});
 for(const f of bundle.outputFiles)if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});else await page.addScriptTag({content:f.text});
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const scan=async()=>{const issues=await page.evaluate(async()=>(await window.axe.run(document.querySelector("main"))).violations.filter(v=>["critical","serious"].includes(v.impact)).map(v=>[v.id,v.nodes.map(n=>n.target)]));assert.deepEqual(issues,[])};
 const click=name=>page.getByRole("button",{name,exact:true}).click();
 const fit=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByText("Learning Studio",{exact:false}).waitFor();
 assert(await page.evaluate(()=>window.roundTrip()));
 const hrefs=await page.getByRole("link").evaluateAll(links=>links.map(a=>a.href));
 assert.equal(hrefs.length,5);
 const targets=["Support · 1","What did Morgan do or say?","4 of 6 selected","New plan · Give reasons for a request","Why this step?"];
 for(const [i,href] of hrefs.entries()){
  const u=new URL(href);
  assert.equal(u.pathname,"/my-learna");
  await page.evaluate(q=>window.route(q),u.search);
  await page.getByText(targets[i],{exact:false}).first().waitFor();
  await fit();await scan();
  if(i===1)assert.equal(await page.getByLabel("Learning goal").inputValue(),"letter");
 }
 for(const q of ["studio=observe","studio=story&learner_id=Ghost","studio=week&studio=observe","studio=observe&learner_id=Morgan&learnerId=Avery","studio=observe&learner_id=Morgan&goal=fractions","studio=observe&learner_id=Avery&goal=missing","studio=constructor","studio=week&goal=letter"]){
  await page.evaluate(q=>window.route(q),q);
  await page.getByRole("alert").waitFor();
  assert(!/Avery|Morgan/.test(await page.locator("main").innerText()));
 }
 assert.deepEqual(errors,[]);
 console.log("5.3 passed • 5 studio routes, 8 rejected links, exact step, mobile layout and axe");
}finally{await browser.close()}
