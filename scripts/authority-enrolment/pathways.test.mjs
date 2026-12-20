import test from 'node:test';
import assert from 'node:assert/strict';
import {submission,nextDay,description,methods} from '../../app/authority-service/pathways.ts';

function form(data){
 const f=new FormData();
 for(const [key,value] of Object.entries(data))f.set(key,value);
 return f;
}
test('family request only submits fields for its selected pathway',()=>{
 const f=form({kind:'area',method:'oral',area:'Science',duration:'temporary',reason:'  Local example ',actor:'someone'});
 assert.deepEqual(submission(f,'request',1),{token:1,kind:'area',area:'Science',duration:'temporary',reason:'Local example'});
 f.set('kind','alternative');
 assert.deepEqual(submission(f,'request',2),{token:2,kind:'alternative',method:'oral',duration:'temporary',reason:'Local example'});
 for(const method of Object.values(methods).flat())assert.notEqual(description({method}),'Individual arrangement');
});
test('review always set and ongoing ignores old end date',()=>{
 const f=form({review:'2027-01-02',until:'2027-02-01',ongoing:'on',reason:'Local decision'});
 for(const op of ['approve','overturn','renew']){
  assert.deepEqual(submission(f,op,3,7),{request:7,token:3,review:'2027-01-02',ongoing:true,reason:'Local decision'});
 }
 f.delete('ongoing');
 assert.equal(submission(f,'approve',3,7).until,'2027-02-01');
 assert.equal(nextDay('2026-12-31'),'2027-01-01');
 assert.equal(nextDay('2028-02-28'),'2028-02-29');
});
test('officer identity and approval terms cannot be supplied in delegation form',()=>{
 const f=form({officer:'other',days:'5',reason:'Local delegation',until:'2027-03-01'});
 assert.deepEqual(submission(f,'delegate',8,2),{request:2,token:8,days:5,reason:'Local delegation'});
});
