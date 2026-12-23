import test from 'node:test';
import assert from 'node:assert/strict';
import {executiveCSV,pilotReconciles,pilotStatus} from '../../app/authority-service/reporting.ts';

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

test('pilot approvals and registrations reconcile separately from general exports',()=>{
 const pilot={total:9,invited:2,expired:1,blocked:1,closed:1,active:5,pending:1,approved:1,conditional:2,refused:1,registered:2,awaiting:1};
 assert.equal(pilotReconciles(pilot),true);
 for(const mismatch of [{registered:3},{active:6},{expired:3},{invited:-1},{refused:0},{total:8}]){
  assert.equal(pilotReconciles({...pilot,...mismatch}),false);
 }
 const general={today:"2026-12-20",rows:[],trend:[]};
 assert.equal(executiveCSV("A",{...general,pilot}),executiveCSV("A",general));
 assert.equal(pilotStatus({decision:null}),"Awaiting decision");
 assert.equal(pilotStatus({decision:"conditional"}),"Approved with conditions · Awaiting registration");
 assert.equal(pilotStatus({decision:"approve",registered:true}),"Approved · Registered");
 assert.equal(pilotStatus({decision:"refuse"}),"Refused");
});

test('registration exceptions export separately from historical totals',()=>{
 const csv=executiveCSV("North",{today:"2028-03-01",rows:[{kind:"all",label:"Authority",files:8,current_count:2,
  late:0,overdue:0,ready:0,soon:0,waiting:0,responses:0,initial:0,renewals:0,conditional:1,expired:0,first30:0,next30:0,final30:0,filed:0,
  suspended:3,registration_closed:2,checks_open:1,checks_late:1}],trend:[{cutoff:"2028-02-29",files:8,current_count:5,late:0,overdue:0}]});
 const [header,current,prior]=csv.split("\r\n");
 assert.match(header,/Overdue condition checks/);
 assert.ok(current.endsWith(",3,2,1,1"));
 assert.equal(header.split(",").length,prior.split(",").length);
});
