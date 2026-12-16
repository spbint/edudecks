import test from 'node:test';
import assert from 'node:assert/strict';
import {executiveCSV} from '../../app/authority-service/reporting.ts';

test('executive export omits assigned staff and protects text values',()=>{
 const csv=executiveCSV('North "A"',{today:'2026-12-16',
  rows:[{kind:'officer',label:'staff@example.test'},{files:1,current_count:0,late:0,overdue:0,ready:0,soon:0,waiting:0,responses:0,initial:0,renewals:0,conditional:0,expired:0,first30:0,next30:0,final30:0,filed:0,kind:'region',label:'\t=1+1'}],
  trend:[{cutoff:'2026-11-30',files:2,current_count:1,late:0,overdue:1}]});
 assert.ok(!csv.includes('staff@example.test'));
 assert.ok(csv.includes('"North ""A"""'));
 assert.ok(csv.includes('"\' =1+1"'));
 assert.match(csv,/2026-11-30.*2,1,0,1/);
 assert.equal(new Set(csv.split('\r\n').map(r=>r.split(',').length)).size,1);
});
