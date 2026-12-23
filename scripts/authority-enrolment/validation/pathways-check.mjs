import assert from "node:assert/strict";

// Called only during the combined session, with the existing office and family.
export async function pathwaysCheck({x,y,rpc,denied,future}){
 const {org,eid,registrar,guardian,officer,admin}=x;
 const call=(who,p_command="read",p_data={},p_id=eid)=>rpc(who,"pathways",{
  p_authority_id:who===guardian||who===y.guardian?null:org,p_id,p_command,p_data
 });
 const act=async(who,op,data={})=>call(who,op,{token:(await call(who)).token,reason:"Local learning arrangements",...data});
 const map=async region=>{
  const {directory}=await rpc(registrar,"rule_preview",{p_authority_id:org});
  await rpc(registrar,"legislative_change",{p_authority_id:org,p_expected:directory.seq,
   p_operation:region?"map":"clear",p_jurisdiction:region,p_source_id:null,p_version:null});
 };
 const dashboard=async()=>{
  const data=await rpc(guardian,"family_dashboard",{});
  assert.equal(data.role,"guardian");
  assert.deepEqual(data.items.map(i=>i.file.id),[eid]);
  assert.ok(!JSON.stringify(data).includes("PRIVATE JOURNAL"));
  return data.items[0];
 };
 await denied(rpc(officer,"family_dashboard",{}));
 await denied(rpc(registrar,"family_dashboard",{}));
 assert.equal((await dashboard()).guide,null);
 await map("AU-VIC");
 for(const user of [officer.beforeMfa,y.guardian,y.registrar,x.successor])await denied(call(user));
 await denied(call(guardian,"read",{},x.pilotId));
 assert.equal((await call(guardian,"list",{},null)).items.find(i=>i.id===eid).profile,"AU-VIC");
 const data={kind:"area",area:"Science",duration:"temporary"};
 const period={review:future(10),until:future(20)};
 const stale=(await call(guardian)).token;
 await denied(act(guardian,"request",{...data,file:{kind:"pdf"}}));
 const opened=await act(guardian,"request",data);
 const request=opened.items[0].id;
 await denied(act(guardian,"withdraw",{request,token:stale}),["PT409"]);
 await denied(act(officer,"approve",{request,...period}));
 await act(registrar,"delegate",{request,days:3});
 assert.equal((await call(officer)).items[0].delegated,true);
 await act(registrar,"recall",{request});
 await denied(act(officer,"decline",{request}));
 await act(registrar,"delegate",{request,days:2});
 await act(officer,"decline",{request});
 await act(guardian,"appeal",{request});
 await denied(act(registrar,"overturn",{request,...period}));
 assert.equal((await dashboard()).guide.pending,1);
 const changed=await act(admin,"overturn",{request,...period});
 assert.deepEqual(changed.projection.coverage.filter(i=>i.status==="outside").map(i=>i.area),["Science"]);
 const summary=await dashboard();
 assert.deepEqual(summary.guide.projection,changed.projection);
 assert.equal(summary.guide.pending,0);
 assert.ok(!JSON.stringify(summary).includes("Local learning arrangements"));
 assert.ok((await call(guardian)).items[0].history.every(e=>!e.actor&&!e.delegate));
 await act(registrar,"renew",{request,review:future(30),ongoing:true});
 assert.equal((await act(registrar,"end",{request})).projection.arrangements.length,0);
 await map("GB-ENG");
 assert.equal((await call(guardian)).items.length,0);
 await denied(act(guardian,"request",data),["22023"]);
 const alt=await act(guardian,"request",{kind:"alternative",method:"oral",duration:"temporary"});
 const approved=await act(registrar,"approve",{request:alt.items[0].id,...period});
 assert.equal(approved.projection.arrangements[0].method,"oral");
 assert.equal(approved.projection.enforceable,false);
 assert.deepEqual((await dashboard()).guide.projection,approved.projection);
 await map(null);
 assert.equal((await dashboard()).guide,null);
 await denied(call(guardian),["PT409"]);
}
