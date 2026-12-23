import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import assert from 'node:assert/strict';
assert.equal(process.env.VERCEL_ENV,'preview');
assert.equal(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname,'owvxggviughmpursepof.supabase.co');
const out=(...a)=>console.log('CHECK',...a);
const env={PATH:process.env.PATH,HOME:'/tmp',NODE_ENV:'test',CI:'true',NO_COLOR:'1'};
const v=spawnSync('node',['node_modules/vitest/vitest.mjs','run','--maxWorkers=2','--reporter=json','--outputFile=/tmp/v-results.json','stripe','billing','checkout','entitlement','onboarding','signup','authMagicLink','authority-enrolment','PublicLaunchTruthfulness','registration','bootstrapFamily'],{env,stdio:'ignore',timeout:140000});
try{const j=JSON.parse(readFileSync('/tmp/v-results.json','utf8'));out('tests',j.numPassedTests,j.numFailedTests,j.numPendingTests);for(const x of j.testResults)if(x.status==='failed')out('failed',x.name.split('/').slice(-3).join('/'),x.assertionResults.filter(y=>y.status==='failed').map(y=>y.title).join('|').slice(0,180));else out('ok',x.name.split('/').pop(),x.assertionResults.length)}catch{out('vitest',v.status)}
const req=(await import('node:module')).createRequire('/tmp/audit/package.json');const chromium=req('@sparticuz/chromium');const pw=req('playwright-core');
const browser=await pw.chromium.launch({args:chromium.args,executablePath:await chromium.executablePath()});
try{const page=await browser.newPage({viewport:{width:390,height:844}});
for(const p of ['/','/login','/signup','/demo','/pricing','/start-free','/contact']){
try{await page.goto('https://www.mylearna.com'+p,{timeout:18000});await page.waitForTimeout(1000);await page.addScriptTag({path:req.resolve('axe-core/axe.min.js')});const result=await page.evaluate(async()=>{const a=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return [location.pathname,document.documentElement.scrollWidth-innerWidth,Math.round(performance.getEntriesByType('navigation')[0].responseStart),Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),a.violations.map(x=>[x.id,x.nodes.length,x.nodes[0].target.join('').slice(0,60)])]});out('page',p,JSON.stringify(result))}catch(e){out('page-error',p,e.name,e.message.slice(0,85))}}
}finally{await browser.close()}
out('done');