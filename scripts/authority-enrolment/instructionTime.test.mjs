import test from "node:test";
import assert from "node:assert/strict";
import {timePlan} from "../../app/authority-service/instructionTime.ts";
import {fieldsFor,scenario} from "../../app/authority-service/rules.ts";

test("Colorado checks actual average and day count independently",()=>{
 const p=timePlan("US-CO",171,171*240,null,"");
 assert.equal(p.remainingDays,1);
 assert.equal(p.averageShortfall,0);
 assert.equal(timePlan("US-CO",173,172*240,null,"").averageShortfall,240);
});
test("extra hours cannot compensate for a short instructional day",()=>{
 assert.equal(timePlan("US-ND",175,720*60,239,"").shortDay,true);
 assert.equal(timePlan("US-GA",180,810*60,270,"").shortDay,false);
 assert.equal(timePlan("US-GA",180,810*60,null,"").shortDay,null);
});
test("annual hours depend on the selected jurisdiction and Nebraska level",()=>{
 assert.equal(timePlan("US-NE",180,1032*60,null,""),null);
 assert.equal(timePlan("US-NE",180,1032*60,null,"elementary").minutesLeft,0);
 assert.equal(timePlan("US-NE",180,1032*60,null,"secondary").minutesLeft,48*60);
 assert.equal(timePlan("US-WI",169,875*60-1,null,"").minutesLeft,1);
});
test("impossible totals and unsupported jurisdictions produce no estimate",()=>{
 for(const [p,d,m,s] of [["US-ND",2,400,240],["US-GA",1,400,100],["US-CO",0,100,null],["US-MD",100,3000,null]])
  assert.equal(timePlan(p,d,m,s,""),null);
});
test("Louisiana approval dates require the October year as a separate input",()=>{
 const rules=[{window:{anchor:"us_approval",calculation:"approval_anniversary"}}];
 assert.deepEqual(fieldsFor(rules).dates,["us_approval","us_year"]);
 const form=new FormData();
 form.set("us_year","2027-01-01");form.set("us_approval","2026-10-10");form.set("us_exit","2025-01-01");
 assert.deepEqual(scenario(rules,form).dates,{us_year:"2027-01-01",us_approval:"2026-10-10"});
});
