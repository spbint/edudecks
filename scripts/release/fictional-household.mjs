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
 assert.deepEqual(learners.map(x=>x.id).sort(),[t.l].sort());
 out('password, household and learners OK');
 out('test account ready');
} catch(err){out('failed',step,err.name)}
try{
 step='chromium';
 browser=await pw.chromium.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
 const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,screen:{width:375,height:812}});
 page.setDefaultTimeout(9000);
 const errors=new Set();
 page.on('pageerror',err=>errors.add(err.name+' '+err.message.replace(/https?:\S+/g,'url').replaceAll(t.email,'fictional').slice(0,140)));
 page.on('response',async r=>{let u=new URL(r.url());if(r.status()>=400&&u.hostname.endsWith('supabase.co')){const b=await r.json().catch(()=>({}));const safe=(b.message||'').match(/column [\w.]+ does not exist|permission denied for [\w ]+|Could not find the function [\w.]+/i); errors.add(r.status()+' '+u.pathname.split('/').slice(0,5).join('/')+' '+(safe?.[0]||b.code||''))}});
 const visit=async p=>{await page.goto(origin+p,{waitUntil:'domcontentloaded',timeout:25000});};
 step='public';for(const route of ['/my-settings','/my-profile','/my-portfolio','/my-reports','/my-pathways','/my-day','/my-calendar','/signup','/','/login']){
 try{await page.goto('https://www.mylearna.com'+route,{waitUntil:'domcontentloaded',timeout:12000});await page.waitForTimeout(1400);out('public',route,new URL(page.url()).pathname,await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))}catch{out('public failed',route)}}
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

 const pause=ms=>page.waitForTimeout(ms);
 const controls=async()=> (await page.locator('button:visible,a:visible').allTextContents()).map(x=>x.trim().slice(0,45)).filter(x=>x).slice(-26).join('|');
 await visit('/my-pathways');await page.getByText('Add to Portfolio',{exact:true}).first().waitFor({timeout:16000});
 const pdfPath=await page.getByText('Download worksheet',{exact:true}).first().getAttribute('href');
 if(pdfPath?.startsWith('/')){const res=await page.request.get('https://www.mylearna.com'+pdfPath);out('live pdf',res.status(),(await res.body()).subarray(0,5).toString());}
 step='mobile capture';
 await page.getByText('Add to Portfolio',{exact:true}).first().click();await pause(3600);
 out('capture context',new URL(page.url()).pathname,Array.from(new URL(page.url()).searchParams.keys()).join('|'));
 const file=page.locator('input[type=file][accept*="image"]').first();
 const buf=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=450;c.height=300;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,450,300);ctx.fillStyle='black';ctx.font='28px sans-serif';ctx.fillText('Fictional worksheet: 3 + 4 = 7',20,100);return c.toDataURL().split(',')[1]});
 await file.setInputFiles({name:'fictional-worksheet.png',mimeType:'image/png',buffer:Buffer.from(buf,'base64')});await pause(800);
 const note=page.locator('textarea:visible').first();if(await note.count())await note.fill('Fictional mobile worksheet practice');
 const box=page.locator('fieldset input[type=checkbox]').first();if(await box.count())await box.check();
 await page.locator('button:visible').filter({hasText:/^Save learning$|^Save learning moment$/}).first().click();
 await pause(6500);out('saved',/saved|capture another/i.test(await body()),Array.from(errors).join(','));
 await visit('/my-portfolio');await pause(5500);out('portfolio',/worksheet|Fictional mobile/i.test(await body()),await page.locator('img:visible').count(),Array.from(errors).join(','));
 step='logout';await page.locator('button[aria-label="Open account menu"]:visible').first().click();await pause(800);out('logout options',(await controls()).replace(/TEAccount[^|]*/g,'Account'));
 await page.locator('button:visible').filter({hasText:/^Sign out$/}).first().click({timeout:3500});await pause(2200);out('logout',new URL(page.url()).pathname);
 for(const route of ['my-profile','my-settings','my-portfolio','my-pathways','my-reports']){await visit('/'+route);await pause(2200);out('gate',route,new URL(page.url()).pathname,(await body()).includes('Indigo'))}
} catch(e){out('browser-failed',step,e.name,e.message.split('\n')[0].replace(/https?:.*/,'').slice(0,110))}
finally{try{const entries=await api(client.from('evidence_entries').select('attachment_urls,capture_source,include_in_portfolio,include_in_report,curriculum_node_ids').eq('family_id',t.f));for(const e of entries){out('evidence',e.capture_source,e.include_in_portfolio,e.include_in_report,e.curriculum_node_ids?.length);for(const name of e.attachment_urls||[]){if(typeof name==='string'&&name.startsWith('family/'+t.f+'/')){await api(client.storage.from('evidence').remove([name]));out('removed photo')}}}}catch{out('verify storage')};await browser?.close();server.kill();await client.auth.signOut({scope:'local'});out('finished')}
