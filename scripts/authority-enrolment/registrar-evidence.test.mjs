import test from 'node:test';
import assert from 'node:assert/strict';
import {briefing,coverage,comparisons} from '../../app/authority-service/review/registrarEvidence.ts';
test('Every comparison is pinned on both sides and is directional',()=>{
 assert.equal(comparisons.length,12);
 for(const [source_id,version,url,id,v,u,note] of comparisons){
  const a={source_id,version,url},b={source_id:id,version:v,url:u};
  assert.equal(coverage(a,b),note);
  assert.equal(coverage(b,a),undefined);
  assert.equal(coverage({...a,version:version+1},b),undefined);
  assert.equal(coverage(a,{...b,url:u+'?changed'}),undefined);
  assert.equal(coverage(a),undefined);
 }
});
test('A changed excerpt or later run cannot inherit a finding',()=>{
 const x={source_id:"US-NY-10",version:1,url:"https://www.schools.nyc.gov/enrollment/enrollment-help/home-schooling"};
 const short="meschool@schools.nyc.gov Call Us Call Monday-Friday, 8am-4pm at 718 935 2343 Other Ways to Graduate Free Student Meals See what's on the menu Transportation See Transportation Overview";
 const long=short.replace('Free Student','Enrollment Forms Family Welcome Centers Home Schooling Meeting Student Needs New Students Transfers Free Student');
 for(const [run_id,previous_excerpt,revised_excerpt] of [[104,long,short],[106,short,long]]){
  const event={...x,run_id,previous_excerpt,revised_excerpt};
  assert.equal(briefing(x,event)[1],'New York City');
  assert.equal(briefing(x,{...event,run_id:run_id+1}),undefined);
  assert.equal(briefing(x,{...event,revised_excerpt:revised_excerpt+'!'}),undefined);
  assert.equal(briefing({...x,version:2},event),undefined);
 }
});
