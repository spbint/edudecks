// Opt-in, disposable loopback test. No hosted keys, real mailboxes or external requests.
import {chromium} from 'playwright-core';
import binary from '@sparticuz/chromium';
import {mkdtempSync,cpSync,writeFileSync,rmSync,mkdirSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';

// Only the surrounding shell, session transport and MFA enrolment page are fixtures.
// The Next page, server action, client, styles and database workflow are the application files.
const adapter=`
import {cookies} from "next/headers";
export async function getServerAuthClient(){
 const token=(await cookies()).get("testSession")?.value;
 const headers={Authorization:"Bearer "+token,"Content-Type":"application/json"};
 return {
  auth:{getUser:async()=>{
   const r=await fetch(process.env.LOCAL_AUTH+"/user",{headers,cache:"no-store"});
   return {data:{user:r.ok?await r.json():null},error:!r.ok};
  }},
  rpc:async(name,args)=>{
   if(!["authority_tas_cases","authority_tas_intake"].includes(name))throw Error();
   const r=await fetch(process.env.LOCAL_REST+"/rpc/"+name,{method:"POST",headers,body:JSON.stringify(args),cache:"no-store"});
   const body=await r.json();
   return r.ok?{data:body}:{error:body};
  }
 };
}`;
export async function tasBrowser({x,db,auth,rest}){
 for(const url of [auth.url,rest.url])assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/);
 assert.equal(new Set(['guardian','officer','registrar','council'].map(k=>x[k].uid)).size,4);
 await db.query("insert into authority_enrolment_private.tas_pilot(enrolment_id,council_id,enabled,fictional) values($1,$2,true,true)",[x.eid,x.council.uid]);
 const modules=dirname(dirname(createRequire(import.meta.url).resolve('next/package.json')));
 const root=mkdtempSync(join(tmpdir(),'tas-ui-'));
 let server,browser;
 try{
  const app='app/authority-service/';
  const put=(path,body)=>{mkdirSync(dirname(join(root,path)),{recursive:true});writeFileSync(join(root,path),body)};
  for(const path of ['tasmania','review/demo/demo.module.css'])cpSync(new URL('../../../'+app+path,import.meta.url),join(root,app+path),{recursive:true});
  symlinkSync(modules,join(root,'node_modules'),'dir');
  put('package.json','{"private":true}');
  put('tsconfig.json',JSON.stringify({compilerOptions:{paths:{"@/*":["./*"]},jsx:"react-jsx",moduleResolution:"bundler",module:"esnext"}}));
  put('app/layout.jsx','export default function Layout({children}){return <html lang="en"><body>{children}</body></html>}');
  put(app+'office/staff-mfa.jsx','export default function Challenge(){return <p>MFA required</p>}');
  put('lib/authority-enrolment/feature.js','export const authorityEnrolmentEnabled=()=>true;');
  put('lib/authority-enrolment/review-backend.js','export const reviewBackend=true;');
  put('lib/auth/serverRouteAuth.js',adapter);
  const probe=createServer().listen(0,'127.0.0.1');await once(probe,'listening');
  const port=probe.address().port;await new Promise(done=>probe.close(done));
  const origin='http://127.0.0.1:'+port,url=origin+'/authority-service/tasmania';
  server=spawn(process.execPath,[join(modules,'next/dist/bin/next'),'dev','--webpack','-H','127.0.0.1','-p',String(port)],{
   cwd:root,detached:true,env:{PATH:process.env.PATH,HOME:root,NEXT_TELEMETRY_DISABLED:'1',LOCAL_AUTH:auth.url,LOCAL_REST:rest.url},stdio:['ignore','ignore','inherit']});
  for(let i=0;;i++){
   if(i>100||server.exitCode!==null)throw Error('Loopback Next startup failed');
   if(await fetch(url,{redirect:'manual'}).then(r=>r.status===307).catch(()=>false))break;
   await sleep(100);
  }
  browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--disable-dev-shm-usage']});
  async function start(who,width=1366){
   const ctx=await browser.newContext({viewport:{width,height:844},timezoneId:'Australia/Hobart'});
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await ctx.addCookies([{name:'testSession',value:who.access_token,url:origin,httpOnly:true,sameSite:'Strict'}]);
   const p=await ctx.newPage();p.setDefaultTimeout(8000);
   await p.goto(url);
   return p;
  }
  const challenge=await start(x.council.beforeMfa);
  await challenge.getByText('MFA required').waitFor();await challenge.context().close();
  const family=await start(x.guardian,390),officer=await start(x.officer),reviewer=await start(x.council),registrar=await start(x.registrar);
  const click=(p,name)=>p.getByRole('button',{name}).click();
  const open=async p=>{
   await p.reload();
   await click(p,p===reviewer?/Referral /:/Robin Example/);
   await p.getByRole('heading',{name:/workspace/}).waitFor();
   await p.getByRole('button',{name:'Refresh queue',disabled:false}).waitFor();
  };
  const act=async(p,name,...values)=>{
   await open(p);
   await click(p,name);
   const inputs=await p.locator('textarea').all();
   assert.equal(inputs.length,values.length);
   for(const [i,value] of values.entries())await inputs[i].fill(value);
   await p.getByRole('checkbox').check();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await click(p,'Confirm and save');
   await p.getByText(/Saved to the fictional/).waitFor();
   if(p===reviewer)await p.getByText(/No eligible cases/).waitFor();
   console.log('PASS browser',name);
  };
  const hidden=async(p,phrase)=>assert.ok(!(await p.locator('main').textContent()).includes(phrase));
  await reviewer.getByText(/No eligible cases/).waitFor();
  const program=['Example Parent','2027','Prior study','Field study'];
  await act(family,'Submit application',...program);
  await act(registrar,'Refer to THEAC','Review methods');
  await open(reviewer);await hidden(reviewer,program[0]);
  await act(reviewer,'Provide preliminary advice','Proceed to visit');
  await act(registrar,'Issue provisional approval','Likely suitable','Keep a log');
  await act(officer,'Submit report','Visit held','Initial assessment','None','Amend');
  await act(reviewer,'Provide final advice','Private advice');
  await act(registrar,'Request an amendment','Describe evaluation');
  await open(family);await hidden(family,'Private advice');
  await family.getByText(/Amendment requested. Read/).waitFor();
  await act(family,'Submit revised program',...program.slice(0,3),'Field study with log');
  await act(officer,'Submit report','Return visit','Revised assessment','None','Approve');
  await open(reviewer);await hidden(reviewer,'Initial assessment');
  await act(reviewer,'Provide final advice','Suitable with log');
  await act(registrar,'Approve with conditions','Meets criteria','Submit log');
  await act(registrar,'Revise notice supplement','Final wording');
  await open(family);await hidden(family,'Approved with conditions');await hidden(family,'Final wording');await hidden(family,'Submit log');
  await act(registrar,'Release notice');
  await open(family);await family.getByText(/Final wording/).waitFor();
  await family.getByText(/Approved with conditions. Open/).waitFor();
  await act(registrar,'Record approval');
  await registrar.getByText(/Approval recorded in the pilot register/).waitFor();
  const events=(await db.query("select action,version,actor,capacity from authority_enrolment_private.tas_events where enrolment_id=$1 order by seq",[x.eid])).rows;
  assert.equal(events.length,14);
  assert.equal(events.at(-1).version,2);
  for(const e of events)assert.equal(e.actor,x[e.capacity==='family'?'guardian':e.capacity].uid);
  console.log('PASS browser four independent roles, 14 attributed events, two program versions');
 }finally{
  await browser?.close();
  if(server?.pid&&server.exitCode===null){process.kill(-server.pid,'SIGTERM');await Promise.race([once(server,'exit'),sleep(3000)])}
  rmSync(root,{recursive:true,force:true});
 }
}
