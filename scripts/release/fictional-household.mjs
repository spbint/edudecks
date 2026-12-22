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
 step='photo check';const [item]=await api(client.from('evidence_entries').select('image_url,include_in_portfolio,include_in_report').eq('family_id',t.f));
 assert(item.image_url.startsWith('family/'+t.f+'/'));const bucket=client.storage.from('evidence');
 const blob=await api(bucket.download(item.image_url));out('photo',blob.type,blob.size,item.include_in_portfolio,item.include_in_report);
 await api(bucket.remove([item.image_url]));out('removed photo');
 const login=async()=>{await visit('/login?next=%2Fmy-portfolio');await page.getByPlaceholder('Enter your email').fill(t.email);await page.getByText('Use password instead',{exact:true}).click();await page.getByPlaceholder('Enter your password').fill(t.pw);await page.getByPlaceholder('Enter your password').press('Enter');await page.waitForURL('**/my-portfolio*',{timeout:18000});await pause(3600)};
 for(const width of [375,820,1320]){
 await page.setViewportSize({width,height:812});
 if(width!==375)await login();
 step='menu '+width;
 await page.locator('button[aria-label="Open account menu"]:visible').first().click();await pause(700);
 const logout=page.getByRole('menuitem',{name:'Sign out',exact:true}).first();
 out('position',width,await logout.evaluate(el=>{const r=el.getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom),el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))].join(' ')}));
 if(width<900)await logout.tap();else await logout.click();
 await pause(3000);out('logout',width,new URL(page.url()).pathname);
 await visit('/my-portfolio');await pause(2500);out('gate',width,new URL(page.url()).pathname,(await body()).includes('Indigo'));
 }
} catch(e){out('browser-failed',step,e.name,e.message.split('\n')[0].replace(/https?:.*/,'').slice(0,110))}
finally{await browser?.close();server.kill();await client.auth.signOut({scope:'local'});out('finished')}