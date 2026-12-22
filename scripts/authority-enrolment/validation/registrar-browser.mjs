// 4.8P.17. Isolated Linux x64 browser test for the Knowledge component.
// Requires the pinned auth and postgrest binaries alongside the validation helpers,
// pg, @embedded-postgres/linux-x64, esbuild, playwright-core and @sparticuz/chromium.
// Uses only disposable Auth, PostgREST and PostgreSQL. No hosted URL or credentials.
// The browser binding substitutes for the Next server action. Hosted login is a separate check.
import packagedChrome from "@sparticuz/chromium";
import {startAuth} from './auth.mjs';
import {startRest} from './rest.mjs';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
let auth,rest,browser;
import {nativeDatabase} from './pg.mjs';
import {postgres} from '@embedded-postgres/linux-x64';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
const sql=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const migrations=[
 "20261205200000_authority_managed_enrolment",
 "20261213094438_authority_governance_reviews",
 "20261214115827_governance_cycles",
 "20261215093147_connected_family_reviews",
 "20261215093347_authority_notification_worker",
 "20261215100509_guardian_connection",
 "20261215101358_guardian_connection_family_profiles",
 "20261215143000_family_learner_isolation",
 "20261215160000_evidence_integrity",
 "20261215173000_authority_administration",
 "20261216210000_governance_frameworks",
 "20261216220000_governance_registration",
 "20261216230000_governance_reporting",
 "20261218080000_governance_visits",
 "20261218093000_governance_correspondence",
 "20261218110000_governance_case_record",
 "20261218123000_governance_workflow",
 "20261218140000_governance_assurance",
 "20261220090000_governance_tas_cases",
 "20261220140000_tas_intake",
 "20261220160000_governance_case_routing",
 "20261220180000_governance_lifecycle",
 "20261220200000_governance_rules",
 "20261220220000_governance_jurisdictions",
 "20261220230000_governance_configuration",
 "20261221000000_governance_pathways",
 "20261221010000_governance_family",
 "20261221020000_governance_evidence_map",
 "20261221030000_governance_assessment",
 "20261221040000_governance_monitoring",
 "20261221050000_governance_executive",
 "20261221060000_governance_changes",
 "20261221070000_governance_surveillance",
 "20261221071000_governance_watch_targets",
 "20261221080000_governance_knowledge",
 "20261221081000_governance_manual_checks",
 "20261221090000_governance_harmonisation",
 "20261221100000_governance_australia",
 "20261221110000_governance_uk",
 "20261221120000_governance_us_oversight",
 "20261221130000_governance_us_assessment",
 "20261221140000_governance_us_notification",
 "20261221141000_governance_us_filing_sources",
 "20261221150000_governance_us_independent",
 "20261221160000_governance_us_completion",
 "20261221170000_governance_regulatory_assurance",
 "20261221180000_governance_four_frameworks",
 "20261221190000_governance_source_resilience",
 "20261221200000_governance_statutory_audit",
 "20261221210000_governance_statutory_remediation",
 "20261221220000_governance_provision_review",
 "20261221230000_governance_legislative_assurance",
 "20261221233000_governance_reviewer_readiness",
 "20261221235500_governance_legislative_currency",
 "20261221235900_governance_currency_reconciliation",
 "20261222000100_governance_source_recovery",
 "20261222090000_governance_statutory_review",
 "20261222110000_governance_release_controls"
];
let db;
try{
 db=await nativeDatabase(dirname(postgres));
 auth=await startAuth(db.url);
 const password=randomBytes(30).toString('hex');
 await db.exec(`create role anon nologin;create role authenticated nologin;create role service_role nologin;
 create role authenticator login noinherit nosuperuser nobypassrls password '${password}';
 grant anon,authenticated to authenticator;
 grant usage on schema auth to authenticated;
 create or replace function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
 create or replace function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;`);
 await db.exec(sql('portfolio-fixture.sql'));
 await db.exec(`create table public.family_profiles(id uuid primary key,display_name text);
 alter table public.family_members add foreign key(family_id) references public.family_profiles;
 alter table public.learners add column created_by_user_id uuid,alter column id set default gen_random_uuid(),add foreign key(family_id) references public.family_profiles;
 create table public.calendar_items(id uuid primary key,family_id uuid,learner_id uuid,updated_at timestamptz,planned_date date);`);
 for(const n of migrations){
  const src=sql('../../../supabase/migrations/'+n+'.sql');
  await db.exec(/^begin;/im.test(src)?src:'begin;\n'+src+'\ncommit;');
 }
 console.log(migrations.length+' Governance migrations applied to disposable PostgreSQL');

 if(process.argv.includes('--operations504')){
  for(const n of ['20261222200000_tas_family_drafts','20261222210000_family_portfolio_drafts'])await db.exec(sql('../../../supabase/migrations/'+n+'.sql'));
  const uri=new URL(db.url);uri.username='authenticator';uri.password=password;
  rest=await startRest(uri.href,auth.jwtSecret);
  const {exercise}=await import('./operations504.mjs');
  await exercise(db,auth,rest,async()=>{
   await rest.close();
   await db.restoreCopy();
   rest=await startRest(uri.href,auth.jwtSecret);
   return rest;
  });
 }else{
 // Disposable DB only. The marker satisfies the staging script's environment
 // assertion without any network calls, cron jobs, or real watch tickets.
 await db.exec(`create function authority_enrolment_private.dispatch_watch() returns text language sql as $$ select 'owvxggviughmpursepof.supabase.co'::text $$;`);
 await db.exec(sql("staging/review-options-22.sql"));
 await db.exec(sql("staging/review-evidence-23.sql"));
 await db.exec(sql("staging/review-options-24.sql"));
 await db.exec(sql("staging/review-evidence-24.sql"));
 await db.exec(sql("staging/review-evidence-26.sql"));
 await db.exec(sql("staging/secondary-27.sql"));
 await db.exec(sql("staging/secondary-28.sql"));
 await db.exec(sql("staging/scotland-28.sql"));
 await db.exec(sql("staging/research-27.sql"));
 await db.exec(sql("staging/research-28.sql"));
 // Synthetic records in disposable PostgreSQL only.
 const batch=[
  " PUBLIC26 https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF 200 application/pdf 154731 14e78ca905a902612a9310ec6d0e8ca41220fa59316ac473c78cd800db86d3ef content=True",
  " PUBLIC26 https://www.nysed.gov/nonpublic-schools/home-instruction 200 text/html 62685 53223e3df26bf2d04ca521a80da64999f27e92618381d3be3385a5b82eae9e38 content=True",
  " PUBLIC26 https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers 200 text/html 93347 7241b45c3dbdad9fa0e0eb093a56285c2af0441808ca0dfb0f8983604a7228b7 content=True"
];
 const collect=(job,lines)=>db.query("select authority_enrolment_private.collect_secondary_27($1,$2::jsonb)",[job,JSON.stringify(lines)]);
 const fresh=(age=10000)=>batch.map(l=>new Date(Date.now()-age).toISOString()+l);
 const old=fresh(40000);
 await assert.rejects(collect(1,fresh(3600000)));
 await assert.rejects(collect(2,[old[0],old[0],old[1]]));
 await assert.rejects(collect(3,old.slice(0,2)));
 await assert.rejects(collect(4,old.map(l=>l.replace('www.nysed.gov','example.org'))));
 await collect(5,old.map((l,i)=>i===0?l.replace('154731','154730'):i===1?l.replace(/200 text.*/,'HTTP 503'):l));
 const status=async()=> (await db.query("select result from authority_enrolment_private.secondary_live_27 order by source_id")).rows.map(x=>x.result);
 assert.deepEqual(await status(),['different','unavailable','matched']);
 await assert.rejects(collect(6,old));
 await db.exec("update authority_enrolment_private.secondary_https_27 set observed=observed-interval '31 hours'");
 assert.deepEqual(await status(),['expired','expired','expired']);
 const receipt=(id,run,sha,lines)=>db.query("select authority_enrolment_private.collect_secondary_28($1,$2,$3,$4::jsonb)",[id,run,sha,JSON.stringify(lines)]);
 await assert.rejects(receipt(7,21,"bad",fresh()));
 await assert.rejects(receipt(7,21,"a".repeat(40),fresh().slice(1)));
 await receipt(7,21,"a".repeat(40),fresh());
 await assert.rejects(receipt(8,21,"b".repeat(40),fresh(1000)));
 assert.equal((await db.query("select has_function_privilege('authenticated','authority_enrolment_private.collect_secondary_28(bigint,bigint,text,jsonb)','execute') allowed")).rows[0].allowed,false);
 assert.deepEqual(await status(),['matched','matched','matched']);
 assert.equal((await db.query("select has_function_privilege('authenticated','authority_enrolment_private.collect_secondary_27(bigint,jsonb)','execute') allowed")).rows[0].allowed,false);
 const scotPins=[['GB-SCT-CONTACT-KB','696351887555040d0e17e33797ca34af14e853ed0af381693d3b49e3f3b0ed3e'],['GB-SCT-KB','2728a11960fd97469f7661ece97f909c0cd8952b6adf32bdb4079aacb19ec2af']];
 const scot=(age=1000)=>scotPins.map(([id,hash])=>new Date(Date.now()-age).toISOString()+" P28 "+id+" HTML 44431 "+"a".repeat(64)+" "+hash+" "+"b".repeat(64)+" 9569 true");
 const collectScot=(job,run,lines)=>db.query("select authority_enrolment_private.collect_scotland_28($1,$2,$3,$4::jsonb)",[job,run,"c".repeat(40),JSON.stringify(lines)]);
 await assert.rejects(collectScot(9,22,scot(3600000)));
 await assert.rejects(collectScot(9,22,scot().slice(1)));
 await assert.rejects(collectScot(9,22,scot().map(l=>l.replace('9569 true','9569 yes'))));
 await collectScot(9,22,scot());
 assert.equal((await db.query("select count(*)::int as n from authority_enrolment_private.secondary_live_27 where jurisdiction='GB-SCT' and result='matched'")).rows[0].n,2);
 await assert.rejects(collectScot(9,22,scot()));
 assert.equal((await db.query("select has_function_privilege('authenticated','authority_enrolment_private.collect_five_28(bigint,bigint,text,jsonb,jsonb)','execute') allowed")).rows[0].allowed,false);
 console.log('PASS private secondary collector, stale and duplicate batches, wrong edition, expiry, mismatch and outage');
 const org=randomUUID(),sessions=[];
 for(let n=1;n<=3;n++){
  const email='registrar'+n+'@example.test';
  const uid=await auth.register(email),session=await auth.login(email,{mfa:true});
  assert.equal(uid,session.user.id);
  sessions.push(session);
 }
 console.log("PASS three distinct local email and TOTP sessions");
 await db.query("insert into authority_enrolment_private.organisations(id,name,verified_at) values ($1,'Fictional office',now())",[org]);
 for(const session of sessions)await db.query("insert into authority_enrolment_private.staff(authority_id,user_id,is_registrar) values($1,$2,true)",[org,session.user.id]);
 const fixture=sql('release-controls.sql').split(" end loop;\n select x->'audit' into strict a")[1].split(" payload:=")[0];
 await db.exec(`begin;set local search_path=authority_enrolment_private,pg_catalog;
 do $$ declare org uuid:='${org}'; actors uuid[]:=array[null,null,'${sessions[2].user.id}']::uuid[];
 run bigint; a jsonb; doc jsonb; report jsonb:=regulatory_register(org);
 begin select x->'audit' into strict a${fixture} end $$;commit;`);
 const uri=new URL(db.url);uri.username='authenticator';uri.password=password;
 rest=await startRest(uri.href,auth.jwtSecret);
 const bundle=await build({stdin:{contents:`import {createRoot} from 'react-dom/client';
 import {Knowledge} from './app/authority-service/review/Knowledge';
 createRoot(document.getElementById("root")).render(<Knowledge action={window.registrarCall} watch={()=>{}}/>);`,
 resolveDir:dirname(fileURLToPath(import.meta.url))+'/../../..',loader:'tsx'},bundle:true,jsx:'automatic',write:false,outdir:'unused'});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||await packagedChrome.executablePath(),headless:true});
 const pages=[],errors=[];
 for(const session of sessions){
  const page=await browser.newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror',e=>{console.log('page error',e.message);errors.push(e.message)});
  await page.exposeFunction('registrarCall',async(op,args)=>{
   assert.equal(op,'knowledge');
   const res=await fetch(rest.url+'/rpc/authority_knowledge',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({p_authority_id:org,p_data:args.data??{}})});
   const result=await res.json();
   if(!res.ok){console.log('RPC error',result.code,result.message);return {error:{code:result.code}}}
   return {data:result,error:null};
  });
  await page.setContent('<main id="root"></main>');
  for(const file of bundle.outputFiles)if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text});else await page.addScriptTag({content:file.text});
  pages.push(page);
 }
 const [first,peer,author]=pages;
 const open=async page=>{await page.getByRole('combobox',{name:'Jurisdiction'}).selectOption('US-IN');await page.getByRole('heading',{name:'Indiana',exact:true}).waitFor()};
 const button=(p,name)=>p.getByRole('button',{name,exact:true});
 const review=async(page,title,submit)=>{
  await page.getByText(title,{exact:true}).click();
  const form=page.locator('form').filter({has:button(page,submit)});
  for(const input of await form.locator('input[type=checkbox]').all())await input.check();
  await form.locator('textarea').fill('Synthetic independent review of source scope, exceptions, transition dates and fixture evidence.');
  await button(page,submit).click();
  await page.getByText('Framework assessment recorded.',{exact:true}).waitFor();
 };
 await open(first);
 await review(first,'Record framework assessment','Submit for second review');
 assert.equal(await button(first,'Confirm second review').count(),0);
 console.log("PASS first review and self-confirmation exclusion");
 await button(author,'Refresh').click();
 await author.waitForFunction(()=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Refresh'&&!b.disabled));
 await open(author);
 await author.getByText('Report a gap',{exact:true}).click();
 await author.getByText('The second registrar must be independent of the first reviewer and all current evidence submissions.',{exact:true}).waitFor();
 assert.equal(await button(author,'Confirm second review').count(),0);
 console.log('PASS contributor excluded');
 await button(peer,'Refresh').click();
 await button(peer,'Awaiting my independent review · 1').waitFor();
 await button(peer,'Awaiting my independent review · 1').click();
 await review(peer,'Review independently','Confirm second review');
 console.log('PASS independent peer review');await button(peer,'Ready for my staging decision · 1').click();
 const decide=async(title,operation,status)=>{
  await peer.getByText(title,{exact:true}).click();
  const form=peer.locator('form').filter({has:button(peer,operation+' US-IN')});
  await form.locator('textarea').fill('Fictional local registrar workspace readiness exercise.');
  await form.locator('input[type=checkbox]').check();
  await button(peer,operation+' US-IN').click();
  await peer.getByText('US-IN · '+status+'. Live rules unchanged.',{exact:true}).waitFor();
 };
 await decide('Stage this revision','Stage','Staged');
 await button(peer,'Staged · 1').click();
 await decide('Withdraw staging decision','Withdraw','Withdrawn');
 await button(peer,'Withdrawn · 1').click();
 await decide('Stage this revision','Stage','Staged');
 await db.exec(`set search_path=authority_enrolment_private,pg_catalog;
 with w as (insert into watch_runs(receipt) values(sha256(uuid_send(gen_random_uuid()))) returning id)
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome) select w.id,jurisdiction,source_id,version,'changed' from watch_log,w where jurisdiction='US-IN';`);
 await button(peer,'Refresh').click();
 await button(peer,'Quarantined · 63').waitFor();
 await button(peer,'Quarantined · 63').click();
 await open(peer);
 assert.equal(await button(peer,'Stage US-IN').count(),0);
 await peer.getByRole('combobox',{name:'Jurisdiction'}).selectOption('US-NY');
 await peer.getByText('Primary evidence outstanding',{exact:true}).waitFor();
 assert.equal(await button(peer,'Stage US-NY').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS independent confirmation, staging, withdrawal, restaging, source quarantine');
 // Isolated authenticated workbench reads only. Never post draft data.
 const work=await browser.newPage({viewport:{width:390,height:860}});
 const reads=[];
 await work.exposeFunction("loadEvidence",async(op,args)=>{
  assert.ok(["knowledge","surveillance"].includes(op));assert.deepEqual(args,{});reads.push(op);
  const resp=await fetch(rest.url+"/rpc/authority_"+op,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+sessions[0].access_token},body:JSON.stringify({p_authority_id:org,p_data:{}})});
  assert.equal(resp.status,200);const data=await resp.json();
  if(op==='surveillance')assert.equal(data.sources.filter(x=>x.secondary?.result==='matched').length,5);
  return {data,error:null};
 });
 const native=await build({stdin:{contents:`import {createRoot} from 'react-dom/client';
 import {EvidenceWorkbench} from './app/authority-service/review/EvidenceWorkbench';
 createRoot(document.getElementById("root")).render(<EvidenceWorkbench action={window.loadEvidence}/>);`,
 resolveDir:dirname(fileURLToPath(import.meta.url))+'/../../..',loader:'tsx'},bundle:true,jsx:'automatic',write:false,outdir:'unused'});
 await work.setContent('<main id="root"></main>');
 for(const f of native.outputFiles)if(f.path.endsWith('.css'))await work.addStyleTag({content:f.text});else await work.addScriptTag({content:f.text});
 await work.getByText("Current register loaded.").waitFor({timeout:15000});
 await work.getByLabel('Queue').selectOption('6');
 await work.getByText('Secondary HTTPS · matched',{exact:true}).waitFor({timeout:3500});
 assert.equal(await work.getByRole('group',{name:'Publications'}).getByRole('button').count(),5);
 await work.getByLabel('Queue').selectOption('1');
 assert.equal(await work.getByRole('group',{name:'Publications'}).getByRole('button').count(),2);
 await work.getByLabel('Queue').selectOption('7');
 await work.getByLabel('Jurisdiction',{exact:true}).selectOption('US-WI');
 await work.locator('textarea').fill('Proposed amendment only.');await work.getByText('Save revision',{exact:true}).click();
 await work.getByText('Revision history (1)').waitFor();
 assert.deepEqual(reads.sort(),['knowledge','surveillance']);
 console.log('PASS workbench with authenticated knowledge and surveillance, secondary results, two open gaps, one research derivation and local draft isolation');
 await work.close();
 // Exercise the protected surveillance RPC independently of button visibility.
 const call=async(session,data={},authority=org,expected=200)=>{
  const response=await fetch(rest.url+'/rpc/authority_surveillance',{method:'POST',
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
   body:JSON.stringify({p_authority_id:authority,p_data:data})});
  const result=await response.json();
  assert.equal(response.status,expected,result.code||'Unexpected authority response');
  if(expected===403)assert.equal(result.code,'42501');
  return result;
 };
 const [owner,second]=sessions;
 assert.notEqual(owner.user.id,second.user.id);
 await db.query("insert into authority_enrolment_private.legislative_events(authority_id,seq,actor,operation,jurisdiction) values($1,1,$2,'map','US-HI')",[org,owner.user.id]);
 const sample=async outcome=>db.exec(`with w as (insert into authority_enrolment_private.watch_runs(receipt) values(sha256(uuid_send(gen_random_uuid()))) returning id)
 insert into authority_enrolment_private.watch_log(run_id,jurisdiction,source_id,version,outcome)
 select id,'US-HI','US-HI-ASSURANCE-KB',1,'${outcome}' from w`);
 await sample('baseline');
 await db.exec(`with w as (insert into authority_enrolment_private.watch_runs(receipt) values(sha256(uuid_send(gen_random_uuid()))) returning id)
 insert into authority_enrolment_private.watch_log(run_id,jurisdiction,source_id,version,outcome,detail)
 select id,'US-HI','US-HI-FILING-KB',1,'failed','HTTP 404' from w`);
 const row=r=>r.recovery.find(x=>x.source==='US-HI-FILING-KB');
 const data=(r,recovery)=>{
  const {source,seq,run,version,options}=row(r);
  const alt=options.find(x=>x.source==='US-HI-ASSURANCE-KB');
  return {source,seq,run,version,recovery,register:r.register,alternate:alt.source,checked:alt.run,
    reason:'Fictional comparison of the filing section in a disposable fixture.'};
 };
 const nomination=data(await call(owner),'nominate');
 await call(owner.beforeMfa,nomination,org,403);
 await call(owner,nomination,randomUUID(),403);
 const pending=await call(owner,nomination);
 assert.equal(row(pending).state,'Awaiting second reviewer');
 const confirmation=data(pending,'verify');
 await call(owner,confirmation,org,403);
 await call(second,nomination,org,403);
 await call(second,{...confirmation,checked:0},org,403);
 await db.query('update authority_enrolment_private.staff set is_registrar=false where user_id=$1',[second.user.id]);
 await call(second,confirmation,org,403);
 await db.query('update authority_enrolment_private.staff set is_registrar=true where user_id=$1',[second.user.id]);
 const verified=await call(second,confirmation);
 assert.equal(row(verified).state,'Verified fallback');
 assert.equal(row(verified).successes,0);
 assert.equal(row(verified).urgent,true);
 await call(second,confirmation,org,403);
 await sample('changed');
 assert.equal(row(await call(second)).state,'Recheck');
 console.log('PASS MFA, authority scope, registrar role, self-review, stale nomination, wrong run, independent confirmation, replay and changed fallback');
 // The two real identifiers are fixtures only. Never send a decision to hosted staging.
 for(const [region,primary,alt,sequence] of [
  ['US-CT','US-CT-ROUTE-KB','US-CT-PA26-37-P22',2],
  ['US-WI','US-WI-KB','US-WI-DPI-FAQ-P22',3]
 ]){
  await db.query("insert into authority_enrolment_private.legislative_events(authority_id,seq,actor,operation,jurisdiction) values($1,$2,$3,'map',$4)",[org,sequence,owner.user.id,region]);
  const observe=async(source,outcome)=>db.query(`with w as (insert into authority_enrolment_private.watch_runs(receipt) values(sha256(uuid_send(gen_random_uuid()))) returning id)
   insert into authority_enrolment_private.watch_log(run_id,jurisdiction,source_id,version,outcome)
   select id,jurisdiction,source_id,version,$2 from w cross join authority_enrolment_private.watch_groups where source_id=$1`,[source,outcome]);
  await observe(primary,'failed');
  await observe(alt,'baseline');
  const snapshot=await call(owner);
  const item=snapshot.recovery.find(x=>x.source===primary);
  const candidate=item.options.find(x=>x.source===alt);
  assert.equal(candidate.eligible,true);
  if(region==='US-WI'){
   await observe('US-WI-FILING-KB','failed');
   const form=(await call(owner)).recovery.find(x=>x.source==='US-WI-FILING-KB');
   assert.ok(!form.options.some(o=>o.source===alt));
   assert.ok(!form.options.some(o=>o.eligible));
   await observe('US-WI-HOMER-KB','baseline');
   const refreshed=await call(owner);
   const wi=refreshed.recovery.find(x=>x.source===primary);
   const portal=wi.options.find(x=>x.source==='US-WI-HOMER-KB');
   assert.equal(portal.eligible,false);
   assert.match(portal.lead,/Context only/);
   await call(owner,{source:primary,version:wi.version,seq:wi.seq,run:wi.run,register:refreshed.register,
    alternate:portal.source,checked:portal.run,recovery:'nominate',reason:'Test that an unrelated healthy portal cannot replace an FAQ.'},org,403);
  }
  const request={source:primary,version:item.version,seq:item.seq,run:item.run,register:snapshot.register,
   alternate:alt,checked:candidate.run,recovery:'nominate',reason:'Disposable fixture testing the scoped reference and second-review requirement.'};
  await call(owner.beforeMfa,request,org,403);
  const staged=await call(owner,request);
  const find=r=>r.recovery.find(x=>x.source===primary);
  assert.equal(find(staged).state,'Awaiting second reviewer');
  const confirm={...request,seq:find(staged).seq,recovery:'verify'};
  await call(owner,confirm,org,403);
  await call(second,{...confirm,checked:0},org,403);
  assert.equal(find(await call(second,confirm)).state,'Verified fallback');
  await call(second,confirm,org,403);
  await observe(alt,'changed');
  assert.equal(find(await call(second)).state,'Recheck');
  console.log('PASS scoped independent fallback and invalidation in disposable DB',region);
 }
 }
} catch(e){console.error(e.message.slice(0,650),e.stack?.split('\n').slice(-2),e.where);process.exitCode=1}
finally{await browser?.close();await rest?.close();await auth?.close();await db?.close()}
