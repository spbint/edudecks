import test from 'node:test';
import assert from 'node:assert/strict';
import {availableRevision,visibleRules,sourceActions,scenario} from '../../app/authority-service/rules.ts';
const profiles=[{profile:'AU-TAS',today:'2027-01-01',valid_from:'2026-12-20',valid_until:'2027-01-01'}];
test('a mapping resolves only within its own profile coverage',()=>{
 assert.equal(availableRevision(profiles,'AU-TAS'),0);
 assert.equal(availableRevision(profiles,'AU-NSW'),-1);
 assert.equal(availableRevision([{...profiles[0],today:'2027-01-02'}],'AU-TAS'),-1);
 assert.equal(availableRevision([{...profiles[0],today:'2026-12-19'}],'AU-TAS'),-1);
});
test('watch items and superseded references cannot be checked into use',()=>{
 for(const review_state of ['watch','future','expired','amended','due']){
  assert.deepEqual(sourceActions({status:review_state==='watch'?'watch':'reference',review_state}),['flag']);
 }
 assert.deepEqual(sourceActions({status:'reference',review_state:'flagged',operation:'flag'}),['checked']);
});
test('one grade is shown and the complete set is retained',()=>{
 const v={profile:'US-NY',items:Array.from({length:12},(_,i)=>({module:'hours',status:i===6?'required':'outside',grade:i+1}))};
 assert.deepEqual(visibleRules(v),[v.items[6]]);
 assert.equal(v.items.length,12);
 assert.equal(visibleRules({...v,items:v.items.map(i=>({...i,status:'outside'}))})[0].status,'review');
});
test('England placement answers do not enter other profiles',()=>{
 const form=new FormData();form.set('special_school','yes');
 assert.deepEqual(scenario([{when:{special_school:true}}],form).facts,{special_school:true});
 assert.deepEqual(scenario([],form).facts,{});
});
