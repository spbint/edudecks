import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldsFor,scenario} from '../../app/authority-service/rules.ts';
const rules=[
 {id:'locked',mode:'required',when:{selected:true,grade:0},window:{anchor:'expiry'}},
 {id:'never',mode:'prohibited',when:{selected:false}},
 {id:'meeting',mode:'local'}
];
test('only declared facts and local options become controls',()=>{
 const f=fieldsFor(rules);
 assert.deepEqual(f.facts,['selected','grade']);
 assert.deepEqual(f.dates,['expiry']);
 assert.deepEqual(f.local.map(r=>r.id),['meeting']);
});
test('missing values remain unknown and the local choice defaults off',()=>{
 assert.deepEqual(scenario(rules,new FormData()),{facts:{},dates:{},local:{meeting:false}});
});
test('scenario preserves zero and negative answers and ignores undeclared values',()=>{
 const form=new FormData();
 for(const [k,v] of Object.entries({grade:'0',selected:'no',expiry:'2028-02-29',name:'ignore','local.locked':'on','local.never':'on','local.meeting':'on'}))form.set(k,v);
 assert.deepEqual(scenario(rules,form),{facts:{grade:0,selected:false},dates:{expiry:'2028-02-29'},local:{meeting:true}});
});
