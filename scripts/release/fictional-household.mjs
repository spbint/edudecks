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
 step='photo';
 const buf=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
 const path='family/'+t.f+'/learner/'+t.l+'/evidence/'+t.e+'/example.png';
 const bucket=client.storage.from('evidence');
 try {
 await api(client.rpc('mylearna_reserve_evidence_attachment_upload',{p_family_id:t.f,p_learner_id:t.l,p_evidence_entry_id:t.e,p_object_path:path,p_byte_size:buf.length}));
 await api(bucket.upload(path,buf,{contentType:'image/png'}));
 const blob=await api(bucket.download(path));assert(buf.equals(Buffer.from(await blob.arrayBuffer())));
 out('private PNG upload and download OK');
 }finally{
 await api(bucket.remove([path]));
 await api(client.rpc('mylearna_release_evidence_attachment_reservation',{p_object_path:path}));
 out('photo cleanup requested');
 }
} catch(err){out('failed',step,err.name)}
try{
 step='chromium';
 browser=await pw.chromium.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
 const page=await browser.newPage({viewport:{width:1320,height:950}});
 page.setDefaultTimeout(9000);
 const errors=new Set();
 page.on('pageerror',err=>errors.add(err.name));
 page.on('response',r=>{let u=new URL(r.url());if(r.status()>=400&&u.hostname.endsWith('supabase.co'))errors.add(r.status()+' '+u.pathname.split('/').slice(0,4).join('/'))});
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
 await page.getByText(/Indigo|Rowan|Counting shells/i).first().waitFor({timeout:15000});
 step='navigation';
 for(const route of ['my-day','my-calendar','my-portfolio','my-reports','my-pathways','my-learna','my-skills','my-assessments','my-settings','my-profile','my-capture?mode=quick']){
  try{
   await visit('/'+route);
   await page.waitForFunction(()=>document.querySelectorAll('button').length>3,null,{timeout:12000});
   await page.waitForTimeout(800);
   const b=await body();
   out('route',route,new URL(page.url()).pathname,b.length,/Indigo|Rowan/.test(b),/unable to|couldn.t load|something went wrong|failed to load/i.test(b),'errors',Array.from(errors).slice(-5).join(','));
   errors.clear();
  }catch(e){out('route-error',route,e.name)}
 }
 step='capture';
 const input=page.getByPlaceholder('What did your learner notice, make or try?');
 await input.fill('Fictional practice: counted twelve blue counters.');
 await page.getByRole('button',{name:'Save learning moment',exact:true}).click();
 await page.waitForTimeout(2200);
 const saved=await api(client.from('evidence_entries').select('id').eq('family_id',t.f).eq('what_happened','Fictional practice: counted twelve blue counters.'));
 out('capture saved',saved.length);
 step='mobile';
 await page.setViewportSize({width:390,height:844});
 await visit('/my-portfolio');await page.waitForTimeout(2100);
 out('mobile portfolio',/Indigo|Rowan/.test(await body()),'fits',await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await visit('/my-reports');await page.waitForTimeout(2000);
 const pdf=await page.pdf({format:'A4'});out('print bytes',pdf.length);
 out('controls', (await page.getByRole('button').allTextContents()).filter(x=>/report|pdf|print|sign out|log out/i.test(x)).map(x=>x.slice(0,45)).slice(0,12));
} catch(e){out('browser-failed',step,e.name)}
finally{await browser?.close();server.kill();await client.auth.signOut({scope:'local'});out('finished')}
