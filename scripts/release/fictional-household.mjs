import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {createClient} from '@supabase/supabase-js';
import assert from 'node:assert/strict';
const out=(...a)=>console.log('FAMTEST',...a);
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(url,'https://owvxggviughmpursepof.supabase.co');
assert.equal(process.env.VERCEL_ENV,'preview');
const t=JSON.parse(process.env.FICTIONAL_HOUSEHOLD_TEST);
assert(t.email.endsWith('@example.invalid'));
const client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const origin='http://127.0.0.1:3456';
const req=createRequire('/tmp/family/package.json');
const chromium=req('@sparticuz/chromium');
const pw=req('playwright-core');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3456'],{stdio:'ignore'});
let browser;
let step='startup';
async function api(query){
 const {data,error}=await query;
 if(error){out('api-error',step,error.code||error.status);throw Error('api')}
 return data;
}
try{
 step='password';
 const a=await api(client.auth.signInWithPassword({email:t.email,password:t.pw}));
 assert.equal(a.user.id,t.u);
 step='isolation';
 const fam=await api(client.from('family_profiles').select('id'));
 assert.deepEqual(fam.map(x=>x.id),[t.f]);
 const learners=await api(client.from('learners').select('id'));
 assert.deepEqual(learners.map(x=>x.id).sort(),[t.b,t.l].sort());
 out('password, household and learners OK');
 out('test account ready');
} catch(err){out('failed',step,err.name)}
try{
 step='chromium';
 browser=await pw.chromium.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
 const page=await browser.newPage({viewport:{width:1320,height:950}});
 page.setDefaultTimeout(9000);
 const errors=new Set();
 page.on('pageerror',err=>errors.add(err.name));
 page.on('response',async r=>{let u=new URL(r.url());if(r.status()>=400&&u.hostname.endsWith('supabase.co')){const b=await r.json().catch(()=>({}));const safe=(b.message||'').match(/column [\w.]+ does not exist|permission denied for [\w ]+|Could not find the function [\w.]+/i); errors.add(r.status()+' '+u.pathname.split('/').slice(0,5).join('/')+' '+(safe?.[0]||b.code||''))}});
 const visit=async p=>{await page.goto(origin+p,{waitUntil:'domcontentloaded',timeout:25000});};
 step='sign-in';
 await visit('/login?next=%2Fmy-portfolio');
 await page.getByPlaceholder('Enter your email').fill(t.email);
 await page.getByText('Use password instead',{exact:true}).click();
 await page.getByPlaceholder('Enter your password').fill(t.pw);
 await page.getByPlaceholder('Enter your password').press('Enter');
 await page.waitForURL('**/my-portfolio*',{timeout:18000});
 out('browser signed in to portfolio');
 const body=async()=>await page.locator('body').innerText();
 await page.waitForTimeout(3000);
 out('portfolio snapshot', (await page.locator('h1,h2,[role=alert]').allTextContents()).join(' ').replaceAll(t.email,'fictional').slice(0,270),Array.from(errors).join(','));
 await page.reload();await page.waitForTimeout(1800);out('session refresh',new URL(page.url()).pathname,(await body()).includes('Counting shells'));
 step='navigation';
 for(const route of ['my-day','my-calendar','my-portfolio','my-reports','my-pathways','my-learna','my-skills','my-learna?studio=week','my-learna?studio=ilp&learner_id='+t.l,'my-settings','my-profile','my-capture?mode=quick']){
  try{
   await visit('/'+route);
   await page.waitForFunction(()=>document.querySelectorAll('button').length>3,null,{timeout:4000}).catch(()=>{});
   await page.waitForTimeout(1800);
   const b=await body();
   out('route',route.split('&')[0],new URL(page.url()).pathname,b.length,(await page.locator('h1,h2,[role=alert]').allTextContents()).join(' ').replaceAll(t.email,'fictional').slice(0,85),/Indigo|Rowan/.test(b),/unable to|couldn.t load|something went wrong|failed to load/i.test(b),'errors',Array.from(errors).slice(-5).join(','));
   errors.clear();
  }catch(e){out('route-error',route,e.name)}
 }
 step='capture';
 try{
 const input=page.getByPlaceholder('What did your learner notice, make or try?');
 await page.locator('fieldset label').filter({hasText:'Indigo'}).locator('input').check();
 await input.fill('Fictional practice: counted twelve blue counters.');
 await page.getByRole('button',{name:'Save learning moment',exact:true}).click();
 await page.waitForTimeout(2200);
 const saved=await api(client.from('evidence_entries').select('id').eq('family_id',t.f).eq('what_happened','Fictional practice: counted twelve blue counters.'));
 out('capture saved',saved.length,Array.from(errors).join(','),(await page.locator('[role=alert]').allTextContents()).join(' ').slice(0,100));
 }catch(e){out('capture',e.name)}
 step='mobile';
 await page.setViewportSize({width:390,height:844});
 await visit('/my-portfolio');await page.waitForTimeout(2100);
 out('mobile portfolio',/Indigo|Rowan/.test(await body()),'fits',await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await visit('/my-reports');await page.waitForTimeout(2000);
 const pdf=await page.pdf({format:'A4'});out('print bytes',pdf.length);
 out('controls', (await page.getByRole('button').allTextContents()).filter(x=>/report|pdf|print|sign out|log out/i.test(x)).map(x=>x.slice(0,45)).slice(0,12));
 await page.setViewportSize({width:1300,height:900});
 step='report';
 try{
 const click=async re=>page.locator('button:visible').filter({hasText:re}).first().click({timeout:3500});
 await click(/Show historical reports/);
 await click(/Continue report|Preview learning record/);
 for(let i=0;i<4;i++){
 await page.waitForTimeout(900);
 const buttons=await page.locator('button:visible').allTextContents();
 out('report options',buttons.filter(x=>/pdf|preview|ready|finish|review|prepare/i.test(x)).join('|').slice(0,220));
 if(buttons.includes('Download report PDF')){
 const dl=page.waitForEvent('download',{timeout:5000}).catch(()=>null);
 await click(/^Download report PDF$/);
 const d=await dl;
 if(d){const buf=await (await import('node:fs/promises')).readFile(await d.path());out('report pdf',buf.length,buf.subarray(0,5).toString());break}
 }else await click(/Preview learning record|Preview report|Prepare report PDF|Mark as ready|Review report/i);
 }
 }catch(e){out('report',e.name,Array.from(errors).join(','))}
 await visit('/my-profile'); await page.waitForTimeout(2800);
 step='logout';
 await page.locator('button[aria-label="Open account menu"]:visible').first().click();
 await page.getByRole('menuitem',{name:'Sign out',exact:true}).first().click();
 await page.waitForTimeout(2000);await visit('/my-portfolio');await page.waitForTimeout(2400);
 out('after logout',new URL(page.url()).pathname);
} catch(e){out('browser-failed',step,e.name,e.message.split('\n')[0].replace(/https?:.*/,'').slice(0,110))}
finally{await browser?.close();server.kill();await client.auth.signOut({scope:'local'});out('finished')}
