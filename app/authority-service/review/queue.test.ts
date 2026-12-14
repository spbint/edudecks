import {it, expect} from "vitest";
import {prepareQueue, type Case} from "./queue";
const now=new Date(2026,11,28);
const base:Case={role:"officer",id:"1",learner:"A",authority:"Demo",state:"waiting",due:"2026-12-27"};
it("does not treat a submitted response, follow-up or finding as overdue",()=>{
  const list=prepareQueue((["ready","asked","done","closed","new","invite","waiting"] as const).map(state=>({...base,state})),now);
  expect(list.filter(x=>x.late).map(x=>x.row.state)).toEqual(["waiting"]);
  expect(list[0].late).toBe(true);
  expect(list.filter(x=>x.filters.includes("active"))).toHaveLength(5);
});
it("includes today and seven days ahead across year boundaries",()=>{
  const list=prepareQueue(["2026-12-28","2027-01-04","2027-01-05"].map(due=>({...base,due})),now);
  expect(list.map(x=>x.soon)).toEqual([true,true,false]);
});
it("distinguishes the guardian's task from the officer's",()=>{
  expect(prepareQueue([{...base,state:"asked",role:"guardian"}],now)[0].action).toBe("Reply to officer");
  expect(prepareQueue([{...base,state:"asked"}],now)[0].action).toBe("");
});
