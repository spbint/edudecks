import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summariseRoster} from '../../app/authority-service/overview.ts';
const staff=[{id:'a',name:'One'},{id:'b',name:'Two'}];
test('unclaimed invitations and reviews are distinct and each file is counted once',()=>{
  const cases=['invite','ready','ready','waiting','asked','new','done'].map((state,i)=>({
    officer:i===1?'inactive':i===2?'b':'a',state,id:'case-id',name:'Private learner'
  }));
  const result=summariseRoster({staff,cases});
  assert.deepEqual(result.counts,{invite:1,new:1,waiting:1,asked:1,ready:2,done:1});
  assert.equal(result.total,7);
  assert.equal(result.handover,1);
  assert.equal(result.officers.reduce((n,o)=>n+o.files,0)+result.handover,7);
  assert.deepEqual(result.officers[0],{name:'Two',files:1,ready:1});
  assert.doesNotMatch(JSON.stringify(result),/Private learner|case-id/);
});
test('empty authority retains zero-load staff',()=>{
  const result=summariseRoster({staff,cases:[]});
  assert.equal(result.total,0);
  assert.equal(result.officers.length,2);
  assert.equal(result.officers[0].files,0);
});
test('unexpected status cannot silently change totals',()=>{
  assert.throws(()=>summariseRoster({staff,cases:[{officer:'a',state:'unknown'}]}));
});
