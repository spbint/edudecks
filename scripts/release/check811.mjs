import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import assert from 'node:assert/strict';
assert.equal(process.env.VERCEL_ENV,'preview');
assert.equal(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname,'owvxggviughmpursepof.supabase.co');
const out=(...a)=>console.log('CHECK',...a);
const env={PATH:process.env.PATH,HOME:'/tmp',NODE_ENV:'test',CI:'true',NO_COLOR:'1'};
const v=spawnSync('node',['node_modules/vitest/vitest.mjs','run','--maxWorkers=2','--reporter=json','--outputFile=/tmp/v-results.json','stripe','billing','checkout','entitlement','onboarding','signup','authMagicLink','authority-enrolment','PublicLaunchTruthfulness','registration','CanonicalWorkspaceBootstrap','client.loading','bootstrapFamily','MediaStorageSettingsCard','familyReturnPath'],{env,stdio:'ignore',timeout:140000});
try{const j=JSON.parse(readFileSync('/tmp/v-results.json','utf8'));out('tests',j.numPassedTests,j.numFailedTests,j.numPendingTests);for(const x of j.testResults)if(x.status==='failed')out('failed',x.name.split('/').slice(-3).join('/'),x.assertionResults.filter(y=>y.status==='failed').map(y=>y.title).join('|').slice(0,180));else out('ok',x.name.split('/').pop(),x.assertionResults.length)}catch{out('vitest',v.status)}
const server= (await import('node:child_process')).spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3456','-H','127.0.0.1'],{stdio:'ignore'});const req=(await import('node:module')).createRequire('/tmp/audit/package.json');const chromium=req('@sparticuz/chromium');const pw=req('playwright-core');
const browser=await pw.chromium.launch({args:chromium.args,executablePath:await chromium.executablePath()});
try{const page=await browser.newPage({viewport:{width:390,height:844}});
for(const p of ['/demo','/demo?view=capture','/demo?view=portfolio','/signup','/start-free','/login','/pricing','/contact','/']){
try{await page.goto('http://127.0.0.1:3456'+p,{timeout:18000});await page.waitForTimeout(1000);if(p==='/demo'){for(const w of [320,375,768,1280,390]){await page.setViewportSize({width:w,height:844});await page.waitForTimeout(200);out('layout',w,await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))}}await page.addScriptTag({path:req.resolve('axe-core/axe.min.js')});const result=await page.evaluate(async()=>{const a=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return [location.pathname,document.documentElement.scrollWidth-innerWidth,Math.round(performance.getEntriesByType('navigation')[0].responseStart),Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),a.violations.map(x=>[x.id,x.nodes.length,x.nodes[0].target.join('').slice(0,60)])]});out('page',p,JSON.stringify(result))}catch(e){out('page-error',p,e.name,e.message.slice(0,85))}}
}finally{server.kill();await browser.close()}
out('done');