import assert from 'node:assert/strict';
import test from 'node:test';
import {publicationEvidence} from '../../app/authority-service/review/publicationEvidence.ts';
import {leads} from '../../app/authority-service/review/sourceRecovery.ts';
test('Supplemental evidence is edition-specific and carries no authority',()=>{
 let matches=0;
 for(const [source_id,version,url] of leads){
  const x={source_id,version,url},r=publicationEvidence(x);
  if(!r)continue;
  matches++;
  assert.match(r.raw,/^[a-f0-9]{64}$/);
  assert.match(r.normalised,/^[a-f0-9]{64}$/);
  assert.ok(r.markers.length>=2);
  assert.equal(publicationEvidence({...x,version:version+1}),undefined);
  assert.equal(publicationEvidence({...x,url:url+'?new'}),undefined);
  assert.equal(r.approved,undefined);
  assert.equal(r.eligible,undefined);
 }
 assert.equal(matches,21);
});
