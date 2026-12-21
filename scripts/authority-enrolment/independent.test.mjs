import test from "node:test";
import assert from "node:assert/strict";
import {missouriPlan,iowaPlan,indianaPlan} from "../../app/authority-service/instructionTime.ts";
import {routeOptions,scenario} from "../../app/authority-service/rules.ts";

test("Missouri core hours are nested within total hours",()=>{
 assert.deepEqual(missouriPlan(900,520,340),{deficits:[100,80,60],minimum:100});
 assert.equal(missouriPlan(1050,650,390).minimum,10);
 assert.equal(missouriPlan(1000,600,400).minimum,0);
});
test("Impossible subtotals and missing inputs are not forecasts",()=>{
 for(const x of [[80,90,20],[100,20,40],[100,-1,0],[NaN,100,50]])assert.equal(missouriPlan(...x),null);
});
test("Iowa quarterly shortfalls survive a sufficient annual total",()=>{
 assert.deepEqual(iowaPlan([36,38,37,37]),{total:148,missing:[1,0,0,0]});
 assert.equal(iowaPlan([30,37]),null);
 assert.equal(iowaPlan([37.5,38,38,40]),null);
});
test("Indiana credits prior school attendance without inventing hours",()=>{
 assert.equal(indianaPlan(70,110),0);
 assert.equal(indianaPlan(90,65),25);
 assert.equal(indianaPlan(270,110),null);
});
test("Independent route selectors preserve numeric options and exclude other routes",()=>{
 const form=new FormData();
 form.set("ia_route","3");form.set("az_route","5");form.set("nj_route","2");
 for(const [key,value] of form){
  assert.ok(routeOptions[key][Number(value)-1]);
  assert.deepEqual(scenario([{when:{[key]:1}}],form).facts,{[key]:Number(value)});
 }
});
