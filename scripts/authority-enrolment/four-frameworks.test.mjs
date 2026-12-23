import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {scenario,fieldsFor,frameworkRoutes,factNames} from "../../app/authority-service/rules.ts";
const sql=readFileSync(new URL("../../supabase/migrations/20261221180000_governance_four_frameworks.sql",import.meta.url),"utf8");
const packs=new Map(Array.from(sql.matchAll(/when profile='(AU-TAS|AU-VIC|AU-QLD|US-TX)' and revision=1 then .*?\$rules\$([\s\S]+?)\$rules\$::jsonb/g),m=>[m[1],JSON.parse(m[2])]));
test("Each new fact and deadline has a labelled control",()=>{
 assert.equal(packs.size,4);
 for(const rules of packs.values()){
  const {dates,facts}=fieldsFor(rules);
  for(const key of [...dates,...facts])assert.ok(factNames[key],key);
 }
});
test("Every registration route is represented and scoped to its own form",()=>{
 for(const [region,key] of [["AU-QLD","qld_route"],["AU-VIC","vic_route"],["US-TX","tx_route"]]){
  const rules=packs.get(region);
  frameworkRoutes[key].forEach((label,i)=>{
   assert.ok(rules.some(r=>r.when?.[key]===i+1),label);
   const form=new FormData();form.set(key,String(i+1));form.set("us_start","2027-01-01");
   assert.deepEqual(scenario(rules,form),{facts:{[key]:i+1},dates:{},local:{}});
  });
 }
});
test("Tasmanian standards share one program and Texas goals create no separate filings",()=>{
 const standards=packs.get("AU-TAS").filter(r=>r.id.startsWith("hep_"));
 assert.equal(standards.length,10);
 const goals=packs.get("US-TX").filter(r=>r.module==="curriculum");
 assert.equal(goals.length,5);
 assert.ok([...standards,...goals].every(r=>r.mode==="required"&&r.handling!=="submit"));
});
