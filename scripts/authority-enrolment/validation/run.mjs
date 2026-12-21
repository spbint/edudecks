import {pathwaysCheck} from "./pathways-check.mjs";
import {configurationCheck} from "./configuration-check.mjs";
import {tasCheck} from "./tas-check.mjs";
import {requestDefaults,sentGuidance} from "../../../app/authority-service/framework.ts";
import {summariseRoster} from "../../../app/authority-service/overview.ts";
import {nativeDatabase} from './pg.mjs';
import {startAuth} from './auth.mjs';
import {startRest} from './rest.mjs';
import {postgres} from '@embedded-postgres/linux-x64';
import {dirname} from 'node:path';
import {readFileSync} from 'node:fs';
import {randomUUID as uuid,randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';

const sql=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const migrations=[
'20261205200000_authority_managed_enrolment',
'20261213094438_authority_governance_reviews',
'20261214115827_governance_cycles',
'20261215093147_connected_family_reviews',
'20261215093347_authority_notification_worker',
'20261215100509_guardian_connection',
'20261215101358_guardian_connection_family_profiles',
'20261215143000_family_learner_isolation',
'20261215160000_evidence_integrity',
'20261215173000_authority_administration',
'20261216210000_governance_frameworks',
'20261216220000_governance_registration',
'20261216230000_governance_reporting',
'20261218080000_governance_visits',
'20261218093000_governance_correspondence',
'20261218110000_governance_case_record',
'20261218123000_governance_workflow',
'20261218140000_governance_assurance',
'20261220090000_governance_tas_cases',
'20261220140000_tas_intake',
'20261220160000_governance_case_routing',
'20261220180000_governance_lifecycle',
'20261220200000_governance_rules',
'20261220220000_governance_jurisdictions',
'20261220230000_governance_configuration',
'20261221000000_governance_pathways',
'20261221010000_governance_family',
'20261221020000_governance_evidence_map',
'20261221030000_governance_assessment',
'20261221040000_governance_monitoring',
'20261221050000_governance_executive',
'20261221060000_governance_changes',
'20261221070000_governance_surveillance',
'20261221071000_governance_watch_targets',
'20261221080000_governance_knowledge',
'20261221081000_governance_manual_checks',
'20261221090000_governance_harmonisation',
'20261221100000_governance_australia',
'20261221110000_governance_uk',
'20261221120000_governance_us_oversight',
'20261221130000_governance_us_assessment',
'20261221140000_governance_us_notification',
'20261221141000_governance_us_filing_sources',
'20261221150000_governance_us_independent',
'20261221160000_governance_us_completion',
'20261221170000_governance_regulatory_assurance',
'20261221180000_governance_four_frameworks',
'20261221190000_governance_source_resilience',
'20261221200000_governance_statutory_audit'];
let db,auth,rest;
const pass=label=>console.log("PASS",label);
const id=()=>uuid();
const rpc=async(user,name,args={})=>{
 const r=await fetch(rest.url+'/rpc/authority_'+name,{method:'POST',headers:{'Content-Type':'application/json',...(user?{Authorization:'Bearer '+user.access_token}:{})},body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});
 const raw=await r.text(),body=raw?JSON.parse(raw):null;
 if(!r.ok)throw Object.assign(Error(name+' '+r.status+' '+body?.code),{code:body?.code,status:r.status});
 return body;
};
const denied=(p,codes=['42501'])=>assert.rejects(p,e=>codes.includes(e.code));
try{
 db=await nativeDatabase(dirname(postgres));
 auth=await startAuth(db.url);
 const password=randomBytes(30).toString('hex');
 await db.exec(`create role anon nologin;create role authenticated nologin;create role service_role nologin;
 create role authenticator login noinherit nosuperuser nobypassrls password '${password}';
 grant anon,authenticated to authenticator;
 grant usage on schema auth to authenticated;
 create or replace function auth.uid() returns uuid language sql stable as $$select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid$$;
 create or replace function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;`);
 await db.exec(sql('portfolio-fixture.sql'));
 await db.exec(`create table public.family_profiles(id uuid primary key,display_name text);
 alter table public.family_members add foreign key(family_id) references public.family_profiles;
 alter table public.learners add column created_by_user_id uuid,alter column id set default gen_random_uuid(),add foreign key(family_id) references public.family_profiles;
 create table public.calendar_items(id uuid primary key,family_id uuid,learner_id uuid,updated_at timestamptz,planned_date date);`);
 for(const n of migrations){
  const src=sql('../../../supabase/migrations/'+n+'.sql');
  await db.exec(/^begin;/im.test(src)?src:'begin;\n'+src+'\ncommit;');
 }
 pass(migrations.length+' Governance migrations applied to disposable PostgreSQL');
 await db.exec(sql('routing-check.sql'));pass('Routing and closure isolation');
 await db.exec(sql('lifecycle-check.sql'));pass('Lifecycle history and transitions');
 await db.exec(sql('rules-check.sql'));pass('Compliance rules and snapshots');
 await db.exec(sql('jurisdictions-check.sql'));pass('Jurisdiction register and source versions');
 await db.exec(sql('configuration-check.sql'));pass('Configuration review and isolation');
 await db.exec(sql('pathways-check.sql'));pass('Pathways and learner isolation');
 await db.exec(sql('family-check.sql'));pass('Family guidance and dashboard access');
 await db.exec(sql('evidence-map-check.sql'));pass('Evidence mapping grants and anonymous denial');
 await db.exec(sql('assessment-check.sql'));pass('Assessment access and action boundary');
 await db.exec(sql('monitoring-check.sql'));pass('Monitoring signals and support boundaries');
 await db.exec(sql('executive-check.sql'));pass('Executive suppression, outcomes and forecasts');
 await db.exec(sql('changes-check.sql'));pass('Legislative change checks');
 await db.exec(sql('watch-check.sql'));pass('Surveillance checks');
 await db.exec(sql('knowledge-check.sql'));pass('Coverage checks');
 await db.exec(sql('harmonisation-check.sql'));pass('Harmonisation checks');
 await db.exec(sql('australia-check.sql'));pass('Australian coverage checks');
 await db.exec(sql('uk-check.sql'));pass('UK coverage checks');
 await db.exec(sql('us-oversight-check.sql'));pass('US oversight checks');
 await db.exec(sql('us-assessment-check.sql'));pass('US assessment checks');
 await db.exec(sql('us-notification-check.sql'));pass('US notification checks');
 await db.exec(sql('us-independent-check.sql'));pass('US independent checks');
 await db.exec(sql('us-completion-check.sql'));pass('US completion checks');
 await db.exec(sql('regulatory-check.sql'));pass('International assurance');
 await db.exec(sql('four-frameworks-check.sql'));pass('Four framework checks');
 await db.exec(sql('resilience-check.sql'));pass('Source resilience');
 await db.exec(sql('statutory-check.sql'));pass('Statutory audit');
 const assurance=who=>rpc(who.registrar,'assurance',{p_authority_id:who.org});
 for(const command of ['update authority_enrolment_private.workflow_rules set revision=revision',
   'delete from authority_enrolment_private.workflow_rules','truncate authority_enrolment_private.workflow_rules'])
   await denied(db.exec(command),['PT409']);
 const uri=new URL(db.url);uri.username='authenticator';uri.password=password;
 rest=await startRest(uri.href,auth.jwtSecret);
 async function identity(tag,staff=true){
  const email=tag+'@example.test';
  const uid=await auth.register(email);
  const session=await auth.login(email,{mfa:staff});
  assert.equal(session.user.id,uid);
  return {...session,email,uid};
 }
 async function createOffice(tag){
  const org=id(),fam=id(),child=id(),entry=id();
  const users={};
  for(const role of ['admin','registrar','supervisor','officer','successor','guardian','council'])users[role]=await identity(tag+role,role!=='guardian');
  const {admin,registrar,guardian}=users;
  await db.query("insert into authority_enrolment_private.organisations(id,name,verified_at) values ($1,$2,now())",[org,tag]);
  await db.query("insert into authority_enrolment_private.staff(authority_id,user_id,is_registrar,manages_staff) values($1,$2,true,true),($1,$3,true,false)",[org,admin.uid,registrar.uid]);
  await db.query("insert into family_profiles values($1,'Example household')",[fam]);
  await db.query("insert into family_members values($1,$2,'owner')",[fam,guardian.uid]);
  await db.query("insert into learners(id,family_id,first_name,surname) values($1,$2,'Robin','Example')",[child,fam]);
  const stamp=(await db.query("insert into evidence_entries(id,family_id,learner_id,title,what_happened,reflection) values($1,$2,$3,'Place value',$4,'PRIVATE JOURNAL') returning updated_at::text,observed_on::text",[entry,fam,child,tag+' sample'])).rows[0];
  const manage=(p_command='read',p_data={},who=admin)=>rpc(who,'administration',{p_authority_id:org,p_command,p_data});
  await denied(manage('read',{},admin.beforeMfa));
  await denied(manage('read',{},registrar));
  let roster=await manage();
  roster=await manage('team',{version:roster.version,region:tag,department:'Review'});
  for(const role of ['officer','supervisor','successor']){
   const user=users[role].uid;
   await db.query("insert into authority_enrolment_private.staff_clearances values($1,$2,$3,now()+interval '1 hour')",[org,user,registrar.uid]);
   roster=await manage('activate',{version:roster.version,user,role:role==='supervisor'?role:'officer',team:roster.teams[0].id});
  }
  roster=await manage('publish',{version:roster.version,jurisdiction:tag+' policy',focus:'Mathematics',prompt:tag+' example please'});
  pass(tag+' staff clearance, MFA, assignment and policy');
  return {tag,org,child,fam,entry,stamp,manage,...users};
 }
 const offices=[await createOffice('north'),await createOffice('south')];
 {
  const [a,b]=offices;
  const catalogue=x=>rpc(x.registrar,'rule_preview',{p_authority_id:x.org});
  const change=(who,seq,op,region=null,key=null)=>rpc(who,'legislative_change',{
   p_authority_id:a.org,p_expected:seq,p_operation:op,p_jurisdiction:region,p_source_id:key,p_version:key?1:null});
  for(const who of [a.guardian,a.officer,b.registrar,a.registrar.beforeMfa])await denied(change(who,0,'map','AU-TAS'));
  await denied(change(a.registrar,0,'map','US-XX'),['22023']);
  await change(a.registrar,0,'map','AU-TAS');
  await denied(change(a.registrar,0,'clear'),['PT409']);
  assert.equal((await catalogue(a)).directory.mapped,'AU-TAS');
  assert.equal((await catalogue(b)).directory.mapped,null);
  await denied(change(a.registrar,1,'checked','GB-ENG','GB-ENG-7'),['22023']);
  await change(a.registrar,1,'flag','AU-TAS','AU-TAS-1');
  const saved=await rpc(a.registrar,'rule_preview',{p_authority_id:a.org,p_command:'save',p_profile:'AU-TAS',p_revision:1,p_day:'2027-01-01'});
  assert.equal(saved.result.enforceable,false);
  assert.equal(saved.result.sources[0].operation,'flag');
  assert.equal((await catalogue(b)).history.length,0);
  await configurationCheck({a,b,rpc,denied});
  await change(a.registrar,2,'clear');
  assert.equal((await catalogue(a)).directory.mapped,null);
  pass('Registrar mapping, version conflicts, watch items and isolated snapshots');
 }

 const workerKey=randomBytes(32).toString('hex');
 await db.query("insert into authority_enrolment_private.notification_worker(verifier) values(sha256(convert_to($1,'UTF8')))",[workerKey]);
 const job=(p_operation,p_id=null)=>rpc(null,'review_mail_job',{p_secret:workerKey,p_operation,p_id});
 async function checkMail(kind,email,extra=[]){
  const items=await job('dispatch');
  assert.deepEqual(items.map(row=>[row.kind,row.email]).sort(),[[kind,email],...extra].sort());
  for(const item of items)assert.equal(await job('ack',item.id),true);
  assert.deepEqual(await job('dispatch'),[]);
 }
 for(const x of offices){
  const y=offices.find(t=>t!==x);
  const {org,officer,registrar,guardian,admin,supervisor,successor,tag}=x;
  const params={p_authority_id:org,p_guardian_email:guardian.email,p_learner_label:'Robin Example',p_request_id:id()};
  await denied(rpc(y.officer,'open_enrolment',params));
  const framework=(who,p_command='read',p_expected=0,p_policy=null)=>rpc(who,'framework',{p_authority_id:org,p_command,p_expected,p_policy});
  const policy={name:tag,registration:'Check identity',cycle:'term',days:14,focus:'Literacy',evidence:'Two samples',criteria:'Independent writing',sufficient:'Demonstrated',visit:'Discuss'};
  assert.deepEqual(await framework(officer),[]);
  await denied(framework(guardian));
  await denied(framework(y.admin));
  await denied(framework(admin.beforeMfa));
  for(const person of [registrar,officer,supervisor])await denied(framework(person,'publish',0,policy));
  await denied(framework(admin,'publish',0,{...policy,days:366}),['22023']);
  await denied(framework(admin,'publish',0,{...policy,criteria:''}),['22023']);
  assert.equal((await framework(admin,'publish',0,policy))[0].revision,1);
  assert.deepEqual((await framework(officer))[0].policy,policy);
  await denied(framework(admin,'publish',0,policy),['PT409']);
  await denied(rpc(officer,'open_enrolment',params),['PT409']);
  await denied(rpc(officer,'checked_enrolment',{...params,p_revision:2}),['PT409']);
  const invite=await rpc(officer,'checked_enrolment',{...params,p_revision:1});
  assert.equal((await db.query('select revision from authority_enrolment_private.registration_checks where enrolment_id=$1',[invite.enrolment_id])).rows[0].revision,1);
  assert.equal((await framework(admin,'publish',1,{...policy,days:28}))[1].policy.days,14);
  assert.equal((await framework(admin,'retire',2))[0].policy,null);
  await denied(rpc(officer,'checked_enrolment',{...params,p_revision:2}),['PT409']);
  pass(tag+' framework permissions, versioning, acknowledgement and retirement');
  const report=async()=>summariseRoster(await rpc(registrar,'review_roster',{p_authority_id:org}));
  await denied(rpc(y.registrar,'review_roster',{p_authority_id:org}));
  await denied(rpc(officer,'review_roster',{p_authority_id:org}));
  assert.equal((await report()).counts.invite,1);
  const stats=(who=registrar)=>rpc(who,'reporting',{p_authority_id:org});
  for(const who of [y.registrar,officer,guardian,registrar.beforeMfa])await denied(stats(who));
  const figures=async()=> (await stats()).rows.find(r=>r.kind==='all');
  assert.equal((await figures()).files,1);
  const visits=(who=officer)=>rpc(who,'visits',{p_authority_id:org});
  assert.deepEqual((await visits()).cases,[]);
  for(const who of [guardian,y.registrar,officer.beforeMfa])await denied(visits(who));
  const claim={p_token:invite.invitation_token};
  const eid=x.eid=invite.enrolment_id;
  const caseFile=(who=officer,authority=org)=>rpc(who,'case_record',{p_authority_id:authority,p_id:eid});
  const flow=(user=officer,args={})=>rpc(user,'workflow',{p_authority_id:org,...args});
  const settings={months:6,days:21,grace:1,lead:30};
  const save={p_expected:0,p_settings:settings};
  for(const user of [guardian,officer.beforeMfa,y.registrar])await denied(flow(user));
  await denied(flow(officer,save));
  assert.deepEqual((await flow()).tasks,[]);
  await denied(flow(registrar,{...save,p_settings:{...settings,months:0}}),['22023']);
  assert.deepEqual((await flow(registrar,save)).settings,settings);
  await denied(flow(admin,save),['PT409']);
  const task=async(kind,user=officer)=>(await flow(user)).tasks.find(t=>t.kind===kind);
  const invited=await caseFile();
  assert.equal(invited.accepted,null);
  assert.equal(invited.contact,guardian.email);
  assert.equal(invited.messages,undefined);
  for(const who of [registrar,guardian,y.officer,officer.beforeMfa])await denied(caseFile(who));
  await denied(caseFile(officer,y.org));
  const chat=(who,p_command='read',args={})=>rpc(who,'correspondence',{
    p_authority_id:who===guardian||who===y.guardian?null:org,p_id:p_command==='list'?null:eid,p_command,
    p_data:{assignment:0,nonce:id(),...args}});
  await denied(chat(officer));
  assert.deepEqual((await chat(officer,'list')).items,[]);
  const registration=(who,p_action='read',p_expected=null,p_date=null,p_conditions=null)=>
   rpc(who,'registration',{p_authority_id:who===guardian?null:org,p_id:eid,p_action,p_expected,
      p_message:tag+' fictional statement',p_date,p_conditions});
  const list=who=>rpc(who,'registration',{p_authority_id:who===guardian?null:org});
  assert.equal((await list(registrar)).items[0].invited,true);
  await denied(registration(registrar));
  await denied(rpc(y.guardian,'claim_invitation',claim));
  assert.equal(await rpc(guardian,'claim_invitation',claim),eid);
  await denied(rpc(guardian,'claim_invitation',claim));
  const pilotInvite=await rpc(officer,'open_enrolment',{...params,p_request_id:id()});
  const pilotId=x.pilotId=await rpc(guardian,'claim_invitation',{p_token:pilotInvite.invitation_token});
  const pilotOffice={...x,eid:pilotId};
  if(process.argv.includes("--tas-browser")&&tag==="north"){
   const {tasBrowser}=await import("./tas-browser.mjs");
   await tasBrowser({x:pilotOffice,db,auth,rest});
  }else await tasCheck({x:pilotOffice,y,db,rpc,denied});
  const pilot=(await stats()).pilot;
  assert.equal(pilot.total,1);
  assert.equal(pilot.registered,tag==='north'?1:0);
  assert.equal(pilot.refused,tag==='south'?1:0);
  assert.equal((await figures()).files,1);
  assert.equal((await assurance(x)).uncovered,0);
  await denied(rpc(guardian,'registration',{p_authority_id:null,p_id:pilotId,p_action:'read'}));
  const links=await rpc(guardian,'my_workspaces');
  assert.deepEqual(links.guardian_enrolments.map(i=>i.id),[eid]);
  assert.deepEqual(links.tasmania_enrolments.map(i=>i.id),[pilotId]);
  pass(tag+' persistent fictional applications, independent advice, decisions and notices');
  const future=n=>new Date(Date.now()+86400000*n).toISOString().slice(0,10);
  await pathwaysCheck({x,y,rpc,denied,future});pass(tag+' learner pathways and independent reconsideration');
  for(const who of [officer.beforeMfa,y.guardian,y.officer,registrar])await denied(chat(who));
  await denied(chat(guardian,'note',{body:'private'}));
  const note=(await chat(officer,'note',{body:'Officer only'})).history[0];
  assert.deepEqual((await chat(guardian)).history,[]);
  assert.equal((await chat(guardian,'list')).items[0].latest,null);
  await denied(chat(guardian,'send',{target:note.id,body:'Bad reply'}));
  await denied(chat(guardian,'file',{target:note.id}));
  await denied(chat(officer,'send',{body:'Bad PDF',file:{kind:'pdf',content:'YWJj'}}),['22023']);
  const content=Buffer.from('%PDF-1.4\n'+' '.repeat(72)+'%%EOF').toString('base64');
  const details={nonce:id(),body:'Request evidence',due:future(2),file:{kind:'pdf',content}};
  const responses=await Promise.all([chat(officer,'send',details),chat(officer,'send',details)]);
  assert.equal(responses[0].history.length,2);
  assert.equal(responses[1].history.length,2);
  await denied(chat(officer,'send',{...details,body:'Nonce changed'}),['PT409']);
  const familyView=await chat(guardian);
  assert.equal(familyView.history.length,1);
  assert.equal(familyView.history[0].actor,undefined);
  assert.ok(!JSON.stringify(familyView).includes('Officer only'));
  const target=familyView.history[0].id;
  assert.equal((await chat(guardian,'file',{target})).content.replaceAll('\n',''),content);
  await denied(chat(y.guardian,'file',{target}));
  await denied(chat(officer,'ack',{target}));
  assert.equal((await chat(guardian,'list')).items[0].unacknowledged,1);
  await chat(guardian,'ack',{target});
  await chat(guardian,'ack',{target});
  assert.equal((await chat(guardian)).history.length,2);
  assert.equal((await chat(guardian,'list')).items[0].unacknowledged,0);
  assert.equal((await chat(guardian,'list')).items[0].nextDue,future(2));
  await chat(guardian,'send',{body:'Unrelated question'});
  assert.equal((await chat(officer,'list')).items[0].waiting,1);
  assert.equal((await chat(officer,'list')).items[0].nextDue,future(2));
  await chat(guardian,'send',{target,body:'Requested response'});
  assert.equal((await chat(officer,'list')).items[0].waiting,0);
  assert.equal((await chat(guardian,'list')).items[0].nextDue,null);
  await assert.rejects(db.query('delete from authority_enrolment_private.correspondence where enrolment_id=$1',[eid]),e=>e.code==='PT409');
  pass(tag+' private notes, attachment access, duplicate delivery, acknowledgements and linked replies');
  await denied(registration(y.registrar));
  await denied(registration(officer.beforeMfa));
  await denied(registration(officer,'apply',0));
  await denied(registration(guardian,'renew',0),['PT409']);
  await denied(registration(registrar,'approve',0,future(30)),['PT409']);
  assert.equal((await registration(guardian,'apply',0)).history[0].framework,1);
  await denied(registration(guardian,'approve',1,future(30)));
  await denied(registration(officer,'approve',1,future(30)));
  await denied(registration(registrar,'conditional',1,future(30)),['22023']);
  await denied(registration(registrar,'approve',1,future(-1)),['22023']);
  assert.ok(await task('apply',registrar));
  assert.equal(await task('apply'),undefined);
  assert.equal((await task('cycle')).target,future(21));
  // Backdate the fixture at insertion. Historical registration events are immutable.
  await db.query(`insert into authority_enrolment_private.registration_events
    (enrolment_id,seq,action,actor,capacity,occurred,message,deadline,framework,authority_name,learner)
    select enrolment_id,2,'intervene',$2,'officer',now()-interval '2 days','Follow up',
     (now() at time zone 'UTC')::date-1,framework,authority_name,learner
    from authority_enrolment_private.registration_events where enrolment_id=$1 and seq=1`,[eid,officer.uid]);
  assert.equal((await figures()).waiting,1);
  assert.ok((await task('intervention',registrar)).escalated);
  assert.equal(await task('apply',registrar),undefined);
  assert.equal((await figures()).overdue,1);
  await denied(registration(registrar,'approve',2,future(30)),['PT409']);
  await registration(guardian,'respond',2);
  assert.equal((await figures()).responses,1);
  assert.equal((await figures()).overdue,0);
  await denied(registration(guardian,'respond',3),['PT409']);
  await registration(officer,'resolve',3);
  await registration(registrar,'conditional',4,future(30),'Provide a term update');
  assert.equal((await task('prepare')).checks.conditional,true);
  assert.equal((await task('prepare',registrar)).checks,null);
  const renewed=await registration(guardian,'renew',5);
  assert.ok(await task('renew',registrar));
  assert.equal(await task('prepare'),undefined);
  assert.ok(renewed.history.every(h=>!('actor' in h)));
  const pending=(await list(guardian)).items[0];
  const monitor=(who=officer,p_command='read',p_data={},p_id=eid)=>rpc(who,'monitoring',{p_authority_id:org,p_command,p_id,p_data});
  for(const user of [guardian,officer.beforeMfa,y.registrar,successor])await denied(monitor(user));
  await denied(monitor(registrar,'read',{},pilotId));
  const limits={version:0,settings:{warning:30,capacity:30,window:180,occurrences:2}};
  await denied(monitor(officer,'settings',limits,null));
  await monitor(registrar,'settings',limits,null);
  await denied(monitor(admin,'settings',limits,null),['PT409']);
  const board=await monitor(registrar,'list',{},null);
  assert.deepEqual(board.cases.map(c=>c.id),[eid]);
  assert.ok(board.cases[0].signals.some(s=>s.kind==='renewal'));
  assert.ok(!JSON.stringify(board).includes('fictional statement'));
  const noteData={reason:'Local support decision',date:future(4),token:(await monitor()).token};
  await monitor(officer,'watch',noteData);
  await denied(monitor(officer,'support',noteData),['PT409']);
  await monitor(officer,'support',{...noteData,token:(await monitor()).token});
  await monitor(officer,'refer',{...noteData,token:(await monitor()).token});
  const referred=await monitor();
  assert.equal(referred.cases[0].priority,3);
  assert.deepEqual(referred.actions,[]);
  await denied(monitor(officer,'resolve',{...noteData,token:referred.token}));
  await monitor(registrar,'resolve',{reason:'Local support completed',token:(await monitor(registrar)).token});
  const closedSupport=await monitor();
  assert.equal(closedSupport.history.length,4);
  assert.ok(closedSupport.cases[0].signals.some(s=>s.kind==='condition'));
  assert.ok(!JSON.stringify(await rpc(guardian,'family_dashboard')).includes(noteData.reason));
  pass(tag+' monitoring thresholds, referral control and separate support history');
  assert.equal(pending.pending,'renew');assert.equal(pending.outcome,'conditional');
  assert.equal(pending.expiry,future(30));
  const briefing=(who=registrar,p_format='view')=>rpc(who,'executive',{p_authority_id:org,p_format});
  for(const who of [y.registrar,officer,guardian,registrar.beforeMfa])await denied(briefing(who));
  const masked=await briefing();
  assert.equal(masked.summary.files,null);
  assert.equal(masked.regions,null);
  assert.equal(masked.trend.length,6);
  assert.equal(masked.forecast.length,3);
  for(const marker of [eid,guardian.email,officer.email,'fictional statement'])assert.ok(!JSON.stringify(masked).includes(marker));
  const printed=await briefing(registrar,'print');
  assert.ok(printed.reference);
  assert.deepEqual(printed.summary,masked.summary);
  await denied(db.exec('delete from authority_enrolment_private.executive_exports'),['PT409']);
  pass(tag+' executive access, suppression and export record');
  const snapshot=await stats();
  const all=snapshot.rows.find(r=>r.kind==='all');
  assert.equal(all.conditional,1);
  assert.equal(all.renewals,1);
  assert.equal(all.first30,1);
  assert.equal(all.next30+all.final30,0);
  assert.equal(all.filed,1);
  assert.equal(snapshot.trend.length,6);
  assert.equal(snapshot.trend.at(-1).current_count,1);
  assert.equal(snapshot.trend[0].files,0);
  assert.ok(!JSON.stringify(snapshot).includes(eid));
  assert.ok(!JSON.stringify(snapshot).includes('fictional statement'));
  for(const kind of ['region','officer','cohort'])assert.equal(snapshot.rows.find(r=>r.kind===kind).files,1);
  await denied(registration(registrar,'approve',6,future(29)),['PT409']);
  assert.ok(await task('condition',registrar));
  await denied(registration(officer,'verify',6));
  await denied(registration(registrar,'approve',6,future(365)),['PT409']);
  await registration(registrar,'verify',6);
  assert.equal((await figures()).checks_open,0);
  const competing=await Promise.allSettled([registration(registrar,'approve',7,future(365)),registration(admin,'approve',7,future(365))]);
  assert.equal(competing.filter(x=>x.status==='fulfilled').length,1);
  const events=(await registration(registrar)).history;
  assert.equal(events.length,8);assert.ok([admin.uid,registrar.uid].includes(events[0].actor));
  assert.equal(events[2].action,'renew');assert.equal(events[3].conditions,'Provide a term update');
  assert.equal((await list(officer)).items[0].outcome,'approve');
  pass(tag+' registration, interventions, conditional decision, renewal and concurrent approval');
  const proposal=await rpc(guardian,'propose_pairing',{p_enrolment:eid,p_family:x.fam,p_child:x.child});
  const verify={p_enrolment:eid,p_proposal:proposal,p_reference:tag+' register'};
  await denied(rpc(y.registrar,'verify_pairing',verify));
  await rpc(registrar,'verify_pairing',verify);
  const key={p_enrolment_id:eid};
  assert.equal((await rpc(guardian,'review_connection',{...key,p_mode:'connect',p_child:x.child,p_family:x.fam,p_proposal:proposal})).linked,true);
  const plan=await rpc(officer,'review_planning',key);
  assert.deepEqual(plan.templates.map(t=>t.jurisdiction),[tag+' policy']);
  const scheduled=await rpc(officer,'review_planning',{...key,p_command:'schedule',
    p_data:{dates:[future(5)],days:9,focus:'Reading',prompt:'Fictional plan'}});
  assert.equal((await task('planned')).target,future(14));
  assert.equal(await task('cycle'),undefined);
  await rpc(officer,'review_planning',{...key,p_command:'cancel',p_data:{id:scheduled.plans[0].id}});
  assert.equal(await task('planned'),undefined);
  assert.ok(await task('cycle'));
  const write=(user,p_action,p_version,p_data)=>rpc(user,'review_write',{...key,p_key:id(),p_action,p_version,p_data});
  const {focus,prompt}=requestDefaults((await framework(admin,'publish',3,policy))[0]);
  await write(officer,'request',0,{focus,prompt,due:future(-1)});
  assert.ok((await task('evidence',registrar)).escalated);
  assert.equal(await task('cycle'),undefined);
  assert.ok(!JSON.stringify(await flow(registrar)).includes(prompt));
  await framework(admin,'publish',4,{...policy,criteria:'New criteria'});
  const sent=(await rpc(guardian,'review_read',key)).events[0].data.prompt;
  assert.equal(sentGuidance(sent).criteria,policy.criteria);
  assert.ok(!sent.includes(policy.registration));
  await checkMail('request',guardian.email,[['escalation',officer.email],['overdue',guardian.email]]);
  assert.equal((await figures()).late,1);
  const share={...key,p_version:1,p_key:id(),p_child:x.child,p_sources:[{id:'e'+x.entry,updatedAt:x.stamp.updated_at}],p_statement:tag+' response',
    p_samples:[{title:'Place value',body:tag+' sample',observed_on:x.stamp.observed_on}],p_files:[]};
  await denied(rpc(guardian,'review_share',{...share,p_child:y.child}),['PT409','42501']);
  const context=()=>rpc(guardian,'evidence_context',{p_id:eid});
  for(const user of [officer,registrar,y.guardian])await denied(rpc(user,'evidence_context',{p_id:eid}));
  await denied(rpc(guardian,'evidence_context',{p_id:pilotId}));
  const mapped=await context();
  assert.equal(mapped.child,x.child);
  assert.equal(mapped.review.version,1);
  assert.ok(!JSON.stringify(mapped).includes('PRIVATE JOURNAL'));
  const entries=await rpc(guardian,'review_samples',{...key,p_learner_id:mapped.child});
  assert.equal(entries.length,1);
  assert.equal(entries[0].id,x.entry);
  const submitMap=overrides=>rpc(guardian,'share_evidence_map',{p_id:eid,p_token:mapped.token,p_key:share.p_key,
    p_sources:[{id:'e'+x.entry,updatedAt:entries[0].updated_at}],p_statement:share.p_statement,p_samples:share.p_samples,...overrides});
  await denied(submitMap({p_token:{...mapped.token,version:0}}),['PT409']);
  await denied(submitMap({p_sources:[{id:'e'+y.entry,updatedAt:entries[0].updated_at}]}),['PT409']);
  if(tag==='north'){
   assert.equal((await submitMap({})).version,2);
   await denied(submitMap({}),['PT409']);
  }else{
   assert.equal((await rpc(guardian,'review_share',share)).version,2);
   assert.equal((await rpc(guardian,'review_share',share)).version,2);
  }
  assert.deepEqual((await context()).prior,[x.entry]);
  assert.equal((await figures()).ready,1);
  await checkMail('submit',officer.email);
  assert.equal(await task('evidence',registrar),undefined);
  assert.equal((await task('assess')).due,future(21));
  const assess=(who,p_version,opts={})=>rpc(who,'review_assessment',{p_authority_id:org,p_enrolment_id:eid,p_version,...opts});
  for(const user of [guardian,officer.beforeMfa,y.officer,registrar,successor])await denied(assess(user,2));
  const assessment=await assess(officer,2);
  assert.equal(assessment.projection,null);
  assert.ok(!JSON.stringify(assessment).includes('PRIVATE JOURNAL'));
  const question={p_action:'question',p_key:id(),p_data:{text:'What changed?'},p_token:assessment.token};
  await denied(assess(officer,2,{...question,p_token:{}}),['PT409']);
  assert.equal((await assess(officer,2,question)).version,3);
  assert.equal((await assess(officer,2,question)).version,3);
  assert.equal((await figures()).late,0);
  assert.equal((await task('clarify')).due,future(21));
  await checkMail('question',guardian.email);
  await write(guardian,'reply',3,{text:'Independent grouping.'});
  const read=who=>rpc(who,'review_read',key);
  const before=await read(officer);
  const beforeTransfer=await assess(officer,4);
  assert.equal(before.version,4);
  assert.equal((await x.manage('read',{},supervisor)).open,1);
  for(const user of [y.officer,y.guardian,y.registrar,y.admin,admin,registrar,supervisor,successor,officer.beforeMfa]){
   await denied(read(user));
   await denied(rpc(user,'review_files',{...key,p_revision:2}));
  }
  pass(tag+' claim, pairing, review, duplicate handling and access boundaries');
  const stamp=minutes=>new Date(Math.floor(Date.now()/60000+minutes)*60000).toISOString();
  const booking={note:'Home review',items:['Progress','Plan'],starts:stamp(-10)};
  const visit=(who,p_action,p_expected,details,assignment=0)=>rpc(who,'visits',{p_authority_id:org,p_id:eid,
    p_action,p_expected,p_data:{assignment,...details}});
  await denied(visit(y.registrar,'schedule',0,booking));
  await denied(visit(officer,'schedule',0,{...booking,items:[]}),['22023']);
  const concurrent=await Promise.allSettled([visit(registrar,'schedule',0,booking),visit(officer,'schedule',0,booking)]);
  assert.equal(concurrent.filter(r=>r.status==='fulfilled').length,1);
  const notes={observations:'Inspected plan',evidence:'Fictional sample A',answers:['Observed','Follow up']};
  await denied(visit(officer,'record',1,notes),['22023']);
  const full={...notes,plan:'Update sample',due:future(5)};
  await denied(visit(registrar,'record',1,full));
  await visit(officer,'record',1,full);
  await denied(visit(officer,'schedule',2,booking),['PT409']);
  await visit(officer,'follow',2,{...booking,starts:stamp(300)});
  await visit(officer,'move',3,{note:'Changed time',starts:stamp(400)});
  await denied(visit(officer,'record',4,full),['22023']);
  const combined=await caseFile();
  assert.equal(combined.visits[0].details.plan,full.plan);
  assert.equal(combined.registration[0].action,'approve');
  assert.equal(combined.sources[2].method,'selected');
  assert.equal(combined.reviews[1].data.samples[0].body,tag+' sample');
  assert.equal(combined.messages.length,5);
  assert.ok(combined.messages.some(m=>m.operation==='note'));
  for(const marker of ['PRIVATE JOURNAL',y.tag,x.entry,x.fam,x.child,content])assert.ok(!JSON.stringify(combined).includes(marker));
  const roster=await x.manage();
  const from=roster.staff.find(s=>s.id===officer.uid);
  const move=await x.manage('handover',{version:roster.version,user:officer.uid,to:successor.uid,count:1,batch:from.batch});
  assert.equal(move.moved,1);
  await denied(rpc(officer,'tas_cases',{p_id:pilotId,p_action:'read'}));
  assert.equal((await stats()).pilot.blocked,1);
  await rpc(registrar,'reassign_enrolment',{p_enrolment_id:pilotId,p_new_officer_id:successor.uid,p_expected_revision:0});
  assert.equal((await rpc(successor,'tas_cases',{p_id:pilotId,p_action:'read'})).role,'officer');
  await denied(read(officer));
  await denied(monitor(officer));
  assert.equal((await monitor(successor)).history.length,4);
  await denied(flow());
  assert.ok(await task('follow',successor));
  await denied(caseFile(officer));
  await denied(caseFile(registrar));
  await denied(visits(officer));
  await denied(chat(officer));
  await denied(chat(officer,'file',{target}));
  await denied(chat(guardian,'send',{body:'Stale'}),['PT409']);
  assert.equal((await chat(successor)).history.length,5);
  assert.equal((await chat(successor,'file',{target})).digest,familyView.history[0].digest);
  assert.equal((await chat(guardian)).history.length,4);
  const inherited=(await visits(successor)).cases[0];
  assert.equal(inherited.history.length,4);
  assert.equal(inherited.history[0].details.plan,full.plan);
  assert.equal(inherited.owner,successor.email);
  await denied(visit(registrar,'move',4,{note:'Stale',starts:stamp(500)}),['PT409']);
  const rev=inherited.assignment;
  await visit(successor,'cancel',4,{note:'Resolve remotely'},rev);
  await denied(visit(successor,'schedule',5,booking,rev),['PT409']);
  await visit(successor,'resolve',5,{note:'Updated sample reviewed'},rev);
  await visit(successor,'schedule',6,booking,rev);
  await visit(successor,'cancel',7,{note:'Cancelled by officer'},rev);
  assert.equal((await visits(successor)).cases[0].history.length,8);
  await assert.rejects(db.query('delete from authority_enrolment_private.visit_events where enrolment_id=$1',[eid]),e=>e.code==='PT409');
  pass(tag+' visit schedule, race, checklist, evidence, corrective plan, follow-up, reassignment and preserved history');
  await denied(registration(officer));
  assert.equal((await registration(successor)).history.length,8);
  await checkMail('reply',successor.email);
  const finding=tag==='north'?'sufficient':'visit';
  const outcome={finding,reason:sentGuidance(sent)[finding]+' · '+tag+' review finding'};
  await denied(write(officer,'record',4,outcome));
  const decision={p_action:'record',p_data:outcome,p_key:id(),p_token:beforeTransfer.token};
  await denied(assess(officer,4,decision));
  await denied(assess(successor,4,decision),['PT409']);
  const currentAssessment=await assess(successor,4);
  assert.equal((await assess(successor,4,{...decision,p_token:currentAssessment.token})).version,5);
  await checkMail('record',guardian.email);
  pass(tag+' notification routing and acknowledgement before and after transfer');
  assert.ok((await task('cycle',successor)).due>future(160));
  assert.equal(await task('follow',successor),undefined);
  pass(tag+' workflow rules, escalation, renewal, transfer and recurring review');
  const finalCase=await caseFile(successor);
  assert.equal(finalCase.state,'done');
  assert.equal(finalCase.visits.length,8);
  assert.equal(finalCase.assignment,rev);
  assert.ok(finalCase.enrolment.some(e=>e.action==='reassigned'));
  await denied(registration(guardian,'suspend',8));
  await registration(registrar,'suspend',8);
  assert.equal((await figures()).current_count,0);
  await denied(registration(guardian,'renew',9),['PT409']);
  await registration(registrar,'resume',9);
  await registration(registrar,'close',10);
  assert.equal((await figures()).registration_closed,1);
  await registration(registrar,'reopen',11);
  assert.equal((await figures()).current_count,1);
  pass(tag+' single case, scoped evidence, messages, registration, visits and handover');
  const record=await read(successor);
  assert.equal(record.version,5);
  assert.equal(record.state,'done');
  const summary=await report();
  assert.equal(summary.total,1);
  assert.equal(summary.counts.done,1);
  assert.equal(summary.officers.find(o=>o.name===successor.email).files,1);
  assert.equal(JSON.stringify(summary).includes('Robin Example'),false);
  pass(tag+' registrar totals, transfer and restricted reporting');
  assert.equal(record.events[4].data.reason,outcome.reason);
  assert.equal(record.seals[2],before.seals[2]);
  assert.deepEqual((await read(guardian)).seals,record.seals);
  const receipt=await rpc(successor,'review_files',{...key,p_revision:2});
  assert.equal(receipt.integrity.digest,record.seals[2]);
  assert.equal(receipt.integrity.method,'selected');
  x.detail={record:{...record,id:eid},receipts:{2:receipt}};
  for(const marker of ['PRIVATE JOURNAL',y.tag,x.entry,x.fam,x.child])assert.equal(JSON.stringify(x.detail).includes(marker),false);
  for(const user of [y.registrar,guardian,supervisor,officer])await denied(rpc(user,'review_audit',key));
  for(const who of [guardian,successor,supervisor,y.registrar,registrar.beforeMfa])
    await denied(rpc(who,'assurance',{p_authority_id:org}));
  const checks=await assurance(x);
  assert.equal(checks.checked,5);
  assert.equal(checks.missing+checks.unmatched+checks.legacy+checks.uncovered,0);
  assert.equal(checks.settings,1);
  assert.ok(checks.threads>0&&checks.reviews>0&&checks.evidence>0);
  assert.equal(checks.attachments,2);
  for(const [k,v] of Object.entries(checks))if(!['at','oldest'].includes(k))assert.ok(Number.isInteger(v),k);
  pass(tag+' registrar assurance, audit coverage and retrieval counts');
  const audit=await rpc(registrar,'review_audit',key);
  for(const action of ['request','submit','question','reply','record','access_files','access_read','access_thread','access_message_file'])assert.ok(audit.some(a=>a.activity===action),action);
  assert.equal(audit.filter(a=>a.activity==='submit').length,1);
  assert.ok(record.enrolment_events.some(a=>a.action==='reassigned'));
  pass(tag+' handover, old-session denial, outcome, fingerprints and registrar audit');
 }
 for(const x of offices){
  for(const who of [x.successor,x.guardian])assert.deepEqual((await rpc(who,'review_queue')).map(c=>c.id),[x.eid]);
  assert.deepEqual(await rpc(x.officer,'review_queue'),[]);
 }
 pass('Separate queues for identically named learners');

 if(process.argv.includes('--browser'))await (await import('./browser.mjs')).browserCheck(offices,rpc);
 const [held,other]=offices;
 await db.query("insert into authority_enrolment_private.review_holds(enrolment_id,reason) values($1,'validation'),($2,'validation')",[held.eid,held.pilotId]);
 for(const user of [held.guardian,held.successor]){
  assert.deepEqual(await rpc(user,'review_queue'),[]);
  await denied(rpc(user,'review_read',{p_enrolment_id:held.eid}));
  await denied(rpc(user,'review_files',{p_enrolment_id:held.eid,p_revision:2}));
 }
 for(const who of [held.successor,held.registrar])assert.deepEqual((await rpc(who,'monitoring',{p_authority_id:held.org})).cases,[]);
 for(const who of [held.successor,held.registrar])assert.deepEqual((await rpc(who,'workflow',{p_authority_id:held.org})).tasks,[]);
 await denied(rpc(held.successor,'case_record',{p_authority_id:held.org,p_id:held.eid}));
 await denied(rpc(held.guardian,'correspondence',{p_authority_id:null,p_id:held.eid,p_command:'read'}));
 await denied(rpc(held.successor,'correspondence',{p_authority_id:held.org,p_id:held.eid,p_command:'read'}));
 assert.deepEqual((await rpc(held.registrar,'visits',{p_authority_id:held.org})).cases,[]);
 assert.equal((await rpc(held.registrar,'reporting',{p_authority_id:held.org})).rows.find(r=>r.kind==='all').files,0);
 await denied(rpc(held.registrar,'registration',{p_authority_id:held.org,p_id:held.eid,p_action:'read'}));
 assert.equal((await rpc(held.guardian,'registration',{p_authority_id:null})).items.length,0);
 await denied(rpc(held.registrar,'review_audit',{p_enrolment_id:held.eid}));
 const restricted=await assurance(held);
 assert.equal(restricted.checked+restricted.threads+restricted.attachments+restricted.reviews,0);
 for(const u of [held.guardian,held.registrar,held.successor,held.council])await denied(rpc(u,'tas_cases',{p_id:held.pilotId,p_action:'read'}));
 const current=await rpc(other.successor,'review_read',{p_enrolment_id:other.eid});
 assert.equal(current.version,process.argv.includes('--browser')?8:5);
 assert.equal(current.seals[2],other.detail.record.seals[2]);
 pass('Held case inaccessible, independent authority still operational');

 // Preserve the original cluster. Restart only the restored copy.
 const manifest=async()=> (await db.query(`select e.id,e.assignment_revision,e.assigned_officer_id,
   (select jsonb_agg(to_jsonb(t) order by seq) from authority_enrolment_private.tas_events t where t.enrolment_id=e.id) tas,
   (select jsonb_agg(to_jsonb(r) order by seq) from authority_enrolment_private.registration_events r where r.enrolment_id=e.id) registration,
   (select count(*) from authority_enrolment_private.review_holds where enrolment_id=e.id) holds,
   (select jsonb_agg(to_jsonb(a) order by sequence_id) from authority_enrolment_private.review_audit a where enrolment_id=e.id) audit_rows,
   (select jsonb_agg(to_jsonb(w) order by revision) from authority_enrolment_private.workflow_rules w where authority_id=e.authority_id) rules,
   (select jsonb_agg(to_jsonb(v) order by revision) from authority_enrolment_private.visit_events v where enrolment_id=e.id) visits,
   (select encode(sha256(convert_to(jsonb_agg(to_jsonb(c) order by id)::text,'UTF8')),'hex')
    from authority_enrolment_private.correspondence c where enrolment_id=e.id) correspondence,
   (select jsonb_agg(encode(digest,'hex') order by revision) from authority_enrolment_private.revision_seals where enrolment_id=e.id) seals
   from authority_enrolment_private.enrolments e order by e.id`)).rows;
 const original=await manifest();
 assert.equal(original.length,4);
 await rest.close();rest=null;
 await db.restoreCopy();
 assert.deepEqual(await manifest(),original);
 rest=await startRest(uri.href,auth.jwtSecret);
 assert.equal((await assurance(other)).missing,0);
 assert.equal((await assurance(held)).checked,0);
 await denied(rpc(other.successor,'assurance',{p_authority_id:other.org}));
 assert.equal((await rpc(other.guardian,'tas_cases',{p_id:other.pilotId,p_action:'read'})).history.at(-1).details.supplement,'Final wording');
 const recovered=await rpc(other.guardian,'review_read',{p_enrolment_id:other.eid});
 assert.deepEqual(recovered.seals,current.seals);
 assert.deepEqual(recovered.events,current.events);
 await denied(rpc(other.officer,'review_read',{p_enrolment_id:other.eid}));
 await denied(rpc(held.guardian,'review_read',{p_enrolment_id:held.eid}));
 await denied(rpc(held.successor,'review_read',{p_enrolment_id:other.eid}));
 pass('Cold backup restored to separate local directory, assignments, audit counts, seals, history and denials verified');
}finally{await rest?.close();await auth?.close();await db?.close()}
