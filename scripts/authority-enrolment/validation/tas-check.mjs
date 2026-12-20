import assert from "node:assert/strict";
export async function tasCheck({x,y,db,rpc,denied}){
 const {guardian,officer,council,registrar,eid}=x;
 const list=u=>rpc(u,"tas_cases");
 const call=(who,p_action="read",p_expected=null,p_details={})=>rpc(who,"tas_cases",{p_id:eid,p_action,p_expected,p_details});
 assert.deepEqual((await list(guardian)).items,[]);
 const late=x.tag==="south";
 await db.query("insert into authority_enrolment_private.tas_pilot(enrolment_id,council_id,enabled,fictional,previous_expiry) values($1,$2,true,true,$3)",[eid,council.uid,late?new Date(Date.now()+30*86400000).toISOString().slice(0,10):null]);
 for(const user of [council,y.registrar,y.guardian,y.council,officer.beforeMfa,x.supervisor])await denied(call(user));
 assert.equal((await list(guardian)).items[0].role,'family');
 let n=0;
 async function post(u,a,d={}){
  assert.equal((await call(u,a,n,d)).saved,++n);
 }
 const program={educators:"Fictional Parent",program:"Field study",period:"2027",background:"Initial outline"};
 await denied(call(guardian,"apply",0,{...program,extra:true}),["22023"]);
 await post(guardian,"apply",program);
 await denied(call(guardian,"apply",0,program),["PT409"]);
 if(late){
  await denied(call(registrar,"direct",n,{reasons:"Skip"}));
  await post(registrar,"late",{reasons:"Relocation"});
  await post(registrar,"direct",{reasons:"Full assessment"});
 }else{
  await post(registrar,"refer",{request:"Assess proposed methods"});
  await denied(call(council.beforeMfa));
  assert.ok((await list(council.beforeMfa)).mfa);
  assert.equal((await list(council)).items[0].role,'council');
  assert.ok(!JSON.stringify(await call(council)).includes(program.educators));
  await denied(call(y.council));
  await post(council,"preAdvice",{advice:"Check log after visit"});
  await denied(call(council));
  await post(registrar,"provisional",{reasons:"Likely to meet standards",conditions:"Maintain log"});
  assert.ok((await call(guardian)).provisional);
 }
 const report={visit:"Fictional visit",assessment:"Review evaluation",other:"None",recommendation:"Amend"};
 await denied(call(registrar,"report",n,report));
 await post(officer,"report",report);
 await denied(call(registrar,"approve",n,{reasons:"Early"}));
 assert.equal((await call(council)).history.at(-1).details.visit,report.visit);
 assert.ok(!(await call(council)).provisional);
 if(!late){
  await post(registrar,"revoke",{reasons:"Assessment pending"});
  await denied(call(registrar,"revoke",n,{reasons:"Repeat"}));
  assert.ok(!(await call(guardian)).provisional);
 }
 await denied(call(council,"approve",n));
 await post(council,"advice",{advice:"Private advice"});
 await denied(call(council));
 if(!late){
  await post(registrar,"request",{request:"Add evaluation method"});
  await post(guardian,"revise",{...program,program:"Field study with log"});
  await denied(call(registrar,"approve",n));
  await post(officer,"report",{...report,recommendation:"Approve"});
  assert.ok((await call(council)).history.every(e=>e.version===2));
  await post(council,"advice",{advice:"Suitable subject to log"});
 }
 const outcome=late?"refuse":"conditional";
 const basis=late?{reasons:"Missing method"}:{reasons:"Standards met",conditions:"Share log"};
 const racing=await Promise.allSettled([registrar,x.admin].map(u=>call(u,outcome,n,basis)));
 assert.equal(racing.filter(r=>r.status==="fulfilled").length,1);
 n++;
 await post(registrar,"draft",{supplement:"First draft"});
 await post(registrar,"draft",{supplement:"Final wording"});
 assert.ok(!JSON.stringify(await call(guardian)).includes("draft"));
 await post(registrar,"release");
 const family=await call(guardian);
 assert.ok(!family.provisional);
 assert.equal(family.history.at(-1).details.supplement,"Final wording");
 assert.ok(!JSON.stringify(family).includes("Private advice"));
 assert.equal((await call(registrar)).history.filter(e=>e.action==="draft").length,2);
 if(late)await denied(call(registrar,"register",n));else await post(registrar,"register");
 await denied(db.query("delete from authority_enrolment_private.tas_events where enrolment_id=$1",[eid]),["PT409"]);
}
