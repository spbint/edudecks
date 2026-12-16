import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestDefaults,sentGuidance} from '../../app/authority-service/framework.ts';
const policy={registration:'Private staff check',name:'North',focus:'Maths',cycle:'term',days:14,evidence:'Two examples',criteria:'Explain the method',sufficient:'Continue',visit:'Follow up'};
const version={policy,revision:3};
test('the deadline crosses a year in UTC and staff instructions stay private',()=>{
 const result=requestDefaults(version,new Date('2026-12-25T23:00:00Z'));
 assert.equal(result.due,'2027-01-08');
 assert.equal(result.cycle,'term');
 assert.equal(result.days,14);
 assert.ok(!result.prompt.includes(policy.registration));
});
test('replacing a policy preserves guidance on a previously sent checklist',()=>{
 const original=requestDefaults(version).prompt;
 const updated=requestDefaults({revision:4,policy:{...policy,cycle:'year',sufficient:'Revised'}});
 assert.equal(updated.cycle,'year');
 assert.equal(sentGuidance(updated.prompt).sufficient,'Revised');
 assert.deepEqual(sentGuidance(original+'\n\nEvidence checklist · 2 examples'),{criteria:policy.criteria,sufficient:'Continue',visit:'Follow up'});
});
test('legacy prompts and retired policies keep the standard workflow',()=>{
 assert.equal(sentGuidance('Please send examples'),null);
 assert.equal(requestDefaults({revision:4,policy:null}),null);
});
test('maximum wording fits an evidence request',()=>{
 const p={...policy,name:'a'.repeat(60),evidence:'b'.repeat(220),criteria:'c'.repeat(160),sufficient:'d'.repeat(60),visit:'e'.repeat(60)};
 const text=requestDefaults({revision:2147483647,policy:p}).prompt;
 assert.ok(text.length<=800);
 assert.equal(sentGuidance(text).criteria,p.criteria);
});
