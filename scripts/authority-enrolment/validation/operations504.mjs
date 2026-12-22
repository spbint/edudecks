// Run via registrar-browser.mjs --operations504 in the disposable loopback harness only.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
export async function exercise(db,auth,rest,restore){
 for(const url of [db.url,auth.url,rest.url])assert.equal(new URL(url).hostname,'127.0.0.1');
 const accounts=[];
 for(const name of ['family','other','officer','successor','manager']){
  const address=name+'@example.test';
  const id=await auth.register(address);
  const session=await auth.login(address,{mfa:accounts.length>=2});
  assert.equal(session.user.id,id);
  accounts.push(session);
 }
 const [family,other,first,next,manager]=accounts;
 console.log('PASS distinct guardian, outsider, two officers and registrar sessions with staff MFA');
 const org=randomUUID(),eid=randomUUID(),kid=randomUUID(),key=randomUUID();
 await db.exec(`begin; set local search_path=authority_enrolment_private,public;
 do $$ declare guardian uuid:='${family.user.id}';office uuid:='${first.user.id}';eid uuid:='${eid}';org uuid:='${org}';
 fam uuid:=gen_random_uuid();kid uuid:='${kid}';sample_id uuid:=gen_random_uuid();
 begin
 insert into organisations(id,name,verified_at) values(org,'Fictional office',now());
 insert into staff(authority_id,user_id,is_registrar) values(org,office,false),(org,'${next.user.id}',false),(org,'${manager.user.id}',true);
 insert into enrolments(id,authority_id,learner_label,guardian_email,guardian_user_id,created_by,request_id,claimed_at)
 values(eid,org,'Fictional learner','family@example.test',guardian,office,gen_random_uuid(),now());
 insert into family_profiles values(fam,'Test Family');
 insert into family_members values(fam,guardian,'owner');
 insert into learners(id,family_id,first_name,surname,created_by_user_id) values(kid,fam,'Fictional','learner',guardian);
 insert into verified_pairings(enrolment_id,authority_id,guardian_id,family_id,learner_id,verified_at,confirmed_at,verified_by,verification_ref)
 values(eid,org,guardian,fam,kid,now(),now(),office,'local verification');
 insert into family_links(enrolment_id,guardian_id,learner_id,family_id) values(eid,guardian,kid,fam);
 insert into evidence_entries(id,family_id,learner_id,title,what_happened) values(sample_id,fam,kid,'Garden','Measured beans');
 insert into review_events values(eid,1,office,'officer','request','{"focus":"Maths","prompt":"Please share evidence."}',now(),gen_random_uuid());
 end $$;commit;`);
 async function rpc(user,fn,args,expected=200){
  const res=await fetch(rest.url+'/rpc/authority_'+fn,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+user.access_token},body:JSON.stringify(args)});
  const data=await res.json();
  assert.equal(res.status,expected,fn+' '+res.status+' '+(data?.code??'')+' '+(data?.message??''));
  return data;
 }
 const snapshot=await rpc(family,'family_dashboard',{});
 assert.equal(snapshot.role,'guardian');
 assert.equal(snapshot.items.length,1);
 assert.equal(snapshot.items[0].file.id,eid);
 assert.equal(snapshot.items[0].evidence.state,'waiting');
 const record=await rpc(family,'review_read',{p_enrolment_id:eid});
 assert.equal(record.role,'guardian');
 assert.equal(record.events[0].action,'request');
 await rpc(other,'review_read',{p_enrolment_id:eid},403);
 assert.equal((await rpc(family,'review_learners',{p_enrolment_id:eid})).length,1);
 const {token,child}=await rpc(family,'evidence_context',{p_id:eid});
 assert.equal(child,kid);
 const [sample]=await rpc(family,'review_samples',{p_enrolment_id:eid,p_learner_id:kid});
 const {id,updated_at,observed_on}=sample;
 const choice={title:'Garden',body:'Measured beans',observed_on};
 const args={p_id:eid,p_mode:'save',p_stamp:null,p_token:token,p_body:{chosen:[{...choice,id,updated_at}],parentNote:'Private reflection'}};
 const {stamp}=await rpc(family,'portfolio_draft',args);
 await rpc(other,'portfolio_draft',{...args,p_mode:'read'},403);
 await rpc(family,'portfolio_draft',args,409);
 const shared=await rpc(family,'share_saved_map',{p_id:eid,p_stamp:stamp,p_token:token,p_key:key,p_sources:[{id:'e'+id,updatedAt:updated_at}],p_samples:[choice],p_statement:'Shared text'});
 assert.equal(shared.version,2);
 console.log('PASS authenticated draft, outsider denied, conflict and submission');
 const thread=(user,command='read',data={},status)=>rpc(user,'correspondence',{p_authority_id:user===family?null:org,p_id:eid,p_command:command,p_data:data},status);
 const {assignment}=await thread(first);
 await thread(first,'note',{assignment,nonce:randomUUID(),body:'Check the date'});
 const send={assignment,nonce:randomUUID(),body:'Correction requested for revision 2. Check the date.'};
 await thread(family,'send',send);
 const dispatch=async()=> (await db.query('select public.authority_review_dispatch($1) batch',[key])).rows[0].batch;
 const [pending]=await dispatch();
 assert.equal(pending.email,'officer@example.test');
 assert.deepEqual(await dispatch(),[]);
 const move={p_enrolment_id:eid,p_new_officer_id:next.user.id,p_expected_revision:assignment};
 await rpc(first,'reassign_enrolment',move,403);
 await rpc(manager,'reassign_enrolment',move);
 await rpc(manager,'reassign_enrolment',move,409);
 await thread(first,'read',{},403);
 await thread(family,'send',{...send,nonce:randomUUID()},409);
 const inherited=await thread(next);
 assert.equal(inherited.history.length,2);
 assert.ok(inherited.history.some(x=>x.operation==='note'));
 const msg=inherited.history.find(x=>x.operation==='send');
 await thread(next,'ack',{assignment:inherited.assignment,target:msg.id,nonce:randomUUID()});
 const visible=(await thread(family)).history;
 assert.ok(!visible.some(x=>x.operation==='note'));
 assert.ok(visible.some(x=>x.operation==='ack'&&x.target===msg.id));
 console.log('PASS handover, stale assignment denied, former officer removed, notes private, correction acknowledged');
 await db.query("update authority_enrolment_private.alerts set next_try=now()-interval '1 second' where id=$1",[pending.id]);
 const retry=await dispatch();
 assert.deepEqual(retry,[{...pending,email:'successor@example.test'}]);
 await db.query('select public.authority_review_ack($1)',[pending.id]);
 await db.query("update authority_enrolment_private.alerts set next_try=now()-interval '1 second' where id=$1",[pending.id]);
 assert.deepEqual(await dispatch(),[]);
 console.log('PASS retry delay, routing to current officer, simulated provider acknowledgement and duplicate suppression');
 const application={p_authority_id:null,p_id:eid,p_action:'apply',p_expected:0,p_message:'Measure and record weekly growth.'};
 const filed=await rpc(family,'registration',application);
 assert.equal(filed.history[0].message,application.p_message);
 assert.equal(filed.history[0].learner,'Fictional learner');
 await rpc(family,'registration',application,409);
 await rpc(other,'registration',{...application,p_action:'read',p_message:null},403);
 const after=await rpc(family,'family_dashboard',{});
 assert.equal(after.items[0].file.pending,'apply');
 assert.equal(after.items[0].evidence.state,'ready');
 assert.equal(after.items[0].unacknowledged,0);
 console.log('PASS family dashboard scope, verified connection, progress and inbox reconciliation');
 console.log('PASS application receipt, duplicate rejection, unrelated account excluded');
 if(process.argv.includes("--restore51")){
  const snapshot=async()=> (await db.query(`select
    (select count(*) from authority_enrolment_private.release_decisions) releases,
    (select jsonb_agg(to_jsonb(e) order by revision) from authority_enrolment_private.review_events e where enrolment_id=$1) events,
    (select jsonb_agg(to_jsonb(e) order by revision) from authority_enrolment_private.revision_seals e where enrolment_id=$1) seals,
    (select jsonb_agg(to_jsonb(e) order by seq) from authority_enrolment_private.registration_events e where enrolment_id=$1) documents,
    (select count(*) from authority_enrolment_private.alerts where enrolment_id=$1 and accepted is not null) accepted`,[eid])).rows[0];
  const before=await snapshot();
  assert.ok(before.seals?.length&&before.documents?.length&&before.events?.length);
  const start=performance.now();
  rest=await restore();
  const elapsed=Math.round(performance.now()-start);
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(await dispatch(),[]);
  await thread(first,'read',{},403);
  await rpc(other,'review_read',{p_enrolment_id:eid},403);
  assert.equal((await thread(next)).history.length,inherited.history.length+1);
  const restored=await rpc(family,'family_dashboard',{});
  assert.deepEqual(restored.items,after.items);
  console.log('PASS isolated cold copy and restore in '+elapsed+' ms, final application, seals, permissions and notification suppression');
 }
}
