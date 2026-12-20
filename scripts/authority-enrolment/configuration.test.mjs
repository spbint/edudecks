import test from "node:test";
import assert from "node:assert/strict";
import {compare,canSubmit,canApprove} from "../../app/authority-service/configuration.ts";
test("comparison shows opt-outs and additions without modifying either revision",()=>{
 const previous=Object.freeze({peer:true,meeting:false,handover:false});
 const proposed=Object.freeze({peer:false,meeting:true,handover:false});
 assert.deepEqual(compare(previous,proposed),{peer:{before:true,after:false},meeting:{before:false,after:true}});
 assert.deepEqual(compare(previous,previous),{});
 assert.deepEqual(compare(proposed,previous).peer,{before:false,after:true});
});
test("only another registrar can approve a current proposal",()=>{
 for(const reg of [false,true])for(const mine of [false,true])for(const stale of [false,true]){
  assert.equal(canApprove(reg,mine,stale),reg===true&&mine===false&&stale===false);
 }
});
test("configuration reasons must be substantive and bounded",()=>{
 assert.equal(canSubmit("         "),false);
 assert.equal(canSubmit("  short  "),false);
 assert.equal(canSubmit("Review before handover"),true);
 assert.equal(canSubmit("x".repeat(501)),false);
});
