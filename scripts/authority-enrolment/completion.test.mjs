import test from "node:test";
import assert from "node:assert/strict";
import {completionRoutes,scenario,factNames} from "../../app/authority-service/rules.ts";
import {readFileSync} from "node:fs";
const migration=readFileSync(new URL("../../supabase/migrations/20261221160000_governance_us_completion.sql",import.meta.url),"utf8");
const packs=new Map(Array.from(migration.matchAll(/\$rules\$([\s\S]+?)\$rules\$::jsonb[^;]+?where j.code='(US-[A-Z]+)'/g),m=>[m[2],JSON.parse(m[1])]));
test("US completion has a labelled control for every route and filing event",()=>{
 assert.equal(packs.size,12);
 for(const rules of packs.values()){
  for(const r of rules){
   if(r.window)assert.ok(factNames[r.window.anchor]);
   for(const key of Object.keys(r.when??{}))assert.ok(factNames[key],key);
  }
 }
 for(const [key,options] of Object.entries(completionRoutes)){
  const rules=packs.get("US-"+key.slice(0,2).toUpperCase());
  options.forEach((label,i)=>{
   assert.ok(label&&rules.some(r=>r.when?.[key]===i+1),label);
   const form=new FormData();
   form.set(key,String(i+1));
   assert.deepEqual(scenario(rules,form).facts,{[key]:i+1});
  });
 }
});
test("Nevada change dates stay separate from residency and withdrawal",()=>{
 const form=new FormData();
 form.set("change_date","2027-02-13");
 form.set("us_year","2028-01-01");
 assert.deepEqual(scenario(packs.get("US-NV"),form).dates,{change_date:"2027-02-13"});
 assert.deepEqual(scenario(packs.get("US-NM"),form).dates,{us_year:"2028-01-01"});
});
test("Tennessee assessments require both independent instruction and a testing grade",()=>{
 assert.deepEqual(packs.get("US-TN").filter(r=>r.module==="evaluation").map(r=>r.when),[5,7,9].map(grade=>({tn_route:1,grade})));
});
