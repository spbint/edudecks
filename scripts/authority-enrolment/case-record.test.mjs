import test from 'node:test';
import assert from 'node:assert/strict';
import {overview,timeline,summary} from '../../app/authority-service/caseRecord.ts';

const today='2026-12-18',at=today+'T08:00:00Z';
const base={name:'Robin',authority:'North',contact:'PRIVATE CONTACT',today,asOf:at,accepted:at,id:'test',
 state:'asked',enrolment:[{action:'opened',at:'2026-12-15T00:00:00Z'}],
 registration:[{action:'renew',occurred:at},{action:'conditional',valid_until:today,conditions:'PRIVATE CONDITIONS',occurred:'2026-12-17T02:00:00Z'}],
 reviews:[{action:'question',version:3,at,data:{due:'2026-12-01',text:'PRIVATE QUESTION'}}],
 messages:[{operation:'note',occurred:at,id:'a',body:'PRIVATE NOTE'},
 {operation:'send',capacity:'officer',id:'b',due:'2026-12-16',occurred:at,body:'PRIVATE MESSAGE'},
 {operation:'ack',target:'b',occurred:at,id:'c'}],
 visits:[{action:'cancel',starts:at,occurred:at,details:{plan:'PRIVATE ACTION',due:today},checklist:[],actor_name:'PRIVATE OFFICER'}]};
test('renewal preserves conditional approval through expiry day',()=>{
 assert.equal(overview(base).registrationState,'Conditional · Renewal pending');
 assert.equal(overview({...base,today:'2026-12-19'}).registrationState,'Expired · Renewal pending');
});
test('acknowledgement does not clear an overdue reply and questions do not inherit deadlines',()=>{
 const w=overview(base).work;
 assert.deepEqual(w.filter(x=>x.late).map(x=>x.label),['Guardian reply requested']);
 assert.ok(w.some(x=>x.label==='Visit action plan'));
 assert.ok(!w.some(x=>x.label==='Scheduled visit'));
 const resolved=overview({...base,messages:[...base.messages,{operation:'send',target:'b',id:'d'}]});
 assert.ok(!resolved.work.some(x=>x.late));
});
test('timeline combines all five sources and keeps private entries distinct',()=>{
 const t=timeline(base);
 assert.equal(t.at(-1).label,'Invitation issued');
 assert.equal(t.length,8);
 assert.equal(new Set(t.map(e=>e.area)).size,6);
 assert.ok(t.find(x=>x.area==='Private notes'));
});
test('summary is built from a limited set of fields',()=>{
 const result=summary(base);
 assert.doesNotMatch(result,/PRIVATE|Private notes|Private officer/);
 assert.match(result,/Guardian reply requested/);
 assert.match(result,/Conditional approval/);
});
test('invitation only has no invented review or application',()=>{
 const invite={...base,accepted:null,inviteExpiry:'2026-12-18T03:00:00Z',reviews:[],registration:[],messages:[],visits:[],state:undefined};
 assert.equal(overview(invite).stage,'Invitation pending');
 assert.equal(overview(invite).work.length,1);
 assert.ok(overview(invite).work[0].late);
});
test("closure retains evidence and reopening reinstates the original deadlines",()=>{
 const closed={...base,registration:[{action:"close",occurred:at},...base.registration]};
 assert.equal(overview(closed).registrationState,"Registration closed");
 assert.ok(!overview(closed).work.some(x=>x.label==="Registrar condition check"));
 assert.ok(overview(closed).work.some(x=>x.label==="Visit action plan"));
 const resumed={...closed,registration:[{action:"reopen",occurred:at},...closed.registration]};
 assert.equal(overview(resumed).registrationState,"Conditional · Renewal pending");
 assert.ok(overview(resumed).work.some(x=>x.label==="Registrar condition check"));
 assert.equal(timeline(resumed).length,timeline(base).length+2);
});
