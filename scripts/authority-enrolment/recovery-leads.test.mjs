import {test} from 'node:test';
import assert from 'node:assert/strict';
import {leadFor,changeNote,leads} from '../../app/authority-service/review/sourceRecovery.ts';
test('Recovery links require an exact version, URL and source',()=>{
 assert.equal(leads.length,56);
 assert.equal(new Set(leads.map(r=>r[0])).size,56);
 for(const [source_id,version,url,,other] of leads){
  const x={source_id,version,url};
  assert.ok(leadFor(x)); assert.equal(leadFor({...x,version:version+1}),undefined);
  assert.equal(leadFor({...x,url:url+'/new'}),undefined);
  assert.equal(new URL(other).protocol,'https:');
 }
});
test('A subsequent Virginia change does not inherit the prior explanation',()=>{
 const item={source_id:'US-VA-KB',version:2,run_id:97,previous_excerpt:'Virginia Law Library',revised_excerpt:'provisions have expired.'};
 assert.match(changeNote(item),/335/);
 assert.equal(changeNote({...item,run_id:98}),null);
 assert.equal(changeNote({...item,version:3}),null);
 assert.equal(changeNote({...item,previous_excerpt:null}),null);
});

test("England matches the registered section and separates the historical snapshot",()=>{
 const x={source_id:'GB-ENG-7',version:1,url:'https://www.legislation.gov.uk/ukpga/2026/21/section/38'};
 const row=leadFor(x);
 assert.match(row[4],/2026-08-17/);
 assert.equal(leadFor({...x,url:row[4]}),undefined);
});
