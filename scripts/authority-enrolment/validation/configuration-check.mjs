import assert from "node:assert/strict";

// Runs only in the combined authenticated suite, reusing its two existing offices.
export async function configurationCheck({a,b,rpc,denied}){
 const call=(who,p_command="read",p_data={})=>rpc(who,"configuration",{p_authority_id:a.org,p_command,p_data});
 const act=async(who,command,data={})=>call(who,command,{token:(await call(who)).token,reason:"Review local handover arrangements",...data});
 const offer=async(who,values)=>{
  const preview=await act(who,"preview",values);
  assert.equal(preview.case_writes,0);
  return (await act(who,"propose",{...values,delta:preview.delta})).seq;
 };
 for(const u of [a.guardian,a.registrar.beforeMfa,b.registrar])await denied(call(u));
 assert.equal((await call(a.officer)).state,"restricted");
 const original=await call(a.registrar);
 const grant={target:a.officer.uid,setting:"staff.peer",days:7};
 const settings={...original.settings,"staff.peer":true};
 await denied(act(a.registrar,"grant",{...grant,days:91}),["22023"]);
 await denied(act(a.registrar,"grant",{...grant,target:b.officer.uid}));
 await denied(act(a.registrar,"preview",{settings:{...settings,renewal:false}}),["22023"]);
 await act(a.registrar,"grant",grant);
 await denied(act(a.officer,"grant",grant));
 await denied(act(a.officer,"preview",{settings:{...settings,"staff.handover":true}}));
 const old=await offer(a.officer,{settings});
 await act(a.registrar,"revoke",grant);
 await denied(act(a.admin,"approve",{proposal:old}));
 await act(a.registrar,"reject",{proposal:old});
 await act(a.registrar,"grant",grant);
 const proposal=await offer(a.officer,{settings});
 await denied(act(a.officer,"approve",{proposal}));
 const approved=await act(a.registrar,"approve",{proposal});
 assert.equal((await call(a.registrar)).version,approved.seq);
 await denied(act(a.registrar,"approve",{proposal}),["PT409"]);
 const rollback=await offer(a.registrar,{restore:0});
 await denied(act(a.registrar,"approve",{proposal:rollback}));
 await act(a.admin,"approve",{proposal:rollback});
 const restored=await call(a.registrar);
 assert.deepEqual(restored.settings,original.settings);
 assert.equal(restored.revisions.length,2);
 assert.equal(restored.revisions[1].settings["staff.peer"],true);
 await denied(act(a.registrar,"grant",{...grant,token:original.token}),["PT409"]);
}
