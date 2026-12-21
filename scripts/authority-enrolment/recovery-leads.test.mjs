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

