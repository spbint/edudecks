// Run with Node 24: node --test scripts/authority-enrolment/workspace.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {selectedAuthority,runScopedReview} from "../../app/authority-service/workspace.ts";
const authorities=[{id:"a",name:"District",is_registrar:true},{id:"b",name:"District"}];
const membership={authorities,staff_mfa_required:false,managed_enrolments:[
  {id:"one",authority_id:"a",can_review:true},{id:"two",authority_id:"b",can_review:true},
  {id:"other",authority_id:"a",can_review:false}],guardian_enrolments:[{id:"family",authority_id:"c"}]};
const queue=async()=>({data:["one","two","other","family"].map(id=>({id,role:id==="family"?"guardian":"officer"})),error:null});
const reject=()=>assert.fail("Unexpected database operation");
test("no implicit first office, stale or unknown selection",()=>{
  assert.equal(selectedAuthority(authorities),undefined);
  assert.equal(selectedAuthority(authorities,"bad","a"),undefined);
  assert.equal(selectedAuthority(authorities,undefined,"bad"),undefined);
  assert.equal(selectedAuthority(authorities,undefined,"b").id,"b");
  assert.equal(selectedAuthority(authorities,"a","b").id,"a");
  assert.equal(selectedAuthority([authorities[1]]).id,"b");
});
for(const [scope,id] of [["a","one"],["b","two"],[null,"family"]]){
  test("queue isolates "+id+" by assignment, role and ID",async()=>{
    const result=await runScopedReview(membership,scope,"queue",{},queue);
    assert.deepEqual(result.data.map(r=>r.id),[id]);
  });
}
for(const op of ["read","files","write","planning","admin"]){
  test(op+" refuses foreign, unassigned and family records before RPC",async()=>{
    for(const id of ["two","other","family",undefined]){
      const r=await runScopedReview(membership,"a",op,{p_enrolment_id:id},reject);
      assert.equal(r.error.code,"42501");
    }
  });
}
test("MFA loss, assignment loss and office removal invalidate stale access",async()=>{
  for(const m of [{...membership,staff_mfa_required:true},{...membership,managed_enrolments:[]},{...membership,authorities:[]}]){
    assert.equal((await runScopedReview(m,"a","read",{p_enrolment_id:"one"},reject)).error.code,"42501");
  }
});
test("current assignment works and role mismatch fails closed",async()=>{
  for(const role of ["officer","guardian"]){
    const result=await runScopedReview(membership,"a","read",{p_enrolment_id:"one"},async name=>{
      assert.equal(name,"authority_review_read");return {data:{role},error:null};
    });
    assert.equal(result.data?.role,role==="officer"?role:undefined);
  }
});
