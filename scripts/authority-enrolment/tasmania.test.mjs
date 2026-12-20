import test from "node:test";
import assert from "node:assert/strict";
import {apply,state,samples,caseFile,reportRows,renewal,standards} from "../../app/authority-service/review/demo/tasmania/model.ts";
const [first,renew,late]=samples;
const run=(c,actions)=>actions.split(" ").reduce((log,key)=>apply(c,log,key),[]);
test("lodgement windows use inclusive 15 and 12 week boundaries",()=>{
 const check=d=>renewal("2027-05-04",d).status;
 assert.deepEqual(["2027-01-18","2027-01-19","2027-02-09","2027-02-10"].map(check),["early","in window","in window","late"]);
 assert.throws(()=>apply(late,[],"intake"));
 assert.equal(run(late,"acceptLate intake").length,2);
 assert.throws(()=>apply(renew,[],"acceptLate"));
 assert.equal(standards({...first,age:13}).length,10);
 assert.equal(standards(first).length,9);
});
test("provisional decision ends on notice or revocation, never compels final approval",()=>{
 assert.throws(()=>run(first,"intake provisional"));
 const path="intake preAdvice provisional";
 const revoked=run(first,path+" revoke");
 assert.equal(state(first,revoked).provisional,false);
 const log=run(first,path+" gap copies advice refuse");
 assert.equal(state(first,log).provisional,true);
 const end=apply(first,log,"notice");
 assert.equal(state(first,end).provisional,false);
 assert.throws(()=>apply(first,end,"register"));
 assert.match(caseFile(first,end),/Tribunal/);
 assert.match(caseFile(first,end),/Lee Wells and Jo Wells/);
});
test("officer report copies and advice precede determination",()=>{
 for(const bad of ["intake direct approve","intake direct report advice","intake direct report copies conditional","intake direct gap copies advice approve"])assert.throws(()=>run(renew,bad));
 const log=run(renew,"intake direct report copies advice conditional notice register");
 assert.equal(state(renew,log).complete,true);
 assert.match(caseFile(renew,log),/Future pathways/);
 assert.equal(reportRows([[],log,[]])[1].at(-1),"simulated");
});
test("amendment invalidates earlier findings and advice without losing history",()=>{
 const log=run(first,"intake direct gap copies advice request amend");
 assert.equal(state(first,log).report,false);
 assert.equal(state(first,log).advice,false);
 assert.throws(()=>apply(first,log,"approve"));
 const end=["report","copies","advice","approve","notice","register"].reduce((l,k)=>apply(first,l,k),log);
 assert.equal(state(first,end).version,2);
 assert.match(caseFile(first,end),/Missing method/);
 assert.match(caseFile(first,end),/Program v2/);
});
