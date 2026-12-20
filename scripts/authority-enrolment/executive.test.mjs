import test from "node:test";
import assert from "node:assert/strict";
import {percent,change,slots,sheets,regulatoryCSV,printable} from "../../app/authority-service/executive.ts";

const row={files:20,current_count:14,late:null,overdue:0};
const report={status:"preview",reference:"ref-123",authority:' =SUM(1,2) <script>alert("test")</script>',jurisdiction:"AU-TAS",
 today:"2027-01-31",generated:"2027-01-31T09:00:00Z",edition:1,summary:{...row,conditional:0,initial:0,renewals:0,
 expired:0,ready:0,suspended:0,registration_closed:0,checks_open:0,checks_late:0,waiting:0,responses:0},
 capacity:30,owners:null,atLimit:null,trend:[{cutoff:"2027-01-31",...row}],
 quality:[{cutoff:"2027-01-31",completed:10,sufficient:5,clarified:null}],
 forecast:[{from:"2027-01-31",to:"2027-03-02",work:12,expiring:6,filed:0}],
 support:{from:"2026-10-04",to:"2027-01-01",active:0,referrals:0,late:0,opened:5,resolved:null,referred:null,formal:0,formalResolved:0},
 regions:[{label:"@Region",...row}],officer:"Private officer",notes:"Private notes"};
test("withholding propagates to rates, differences and staffing estimates",()=>{
 assert.equal(percent(null,10),"Withheld");
 assert.equal(percent(0,0),"No cohort");
 assert.equal(percent(5,10),"50.0%");
 assert.equal(change(null,20),"Change withheld");
 assert.equal(slots(null,10),null);
 assert.equal(slots(21,10),3);
 assert.equal(slots(0,10),0);
 assert.equal(slots(20,0),null);
});
test("protected briefing and CSV use the same published tables and omit private properties",()=>{
 const csv=regulatoryCSV(report),html=printable(report);
 for(const text of [csv,html]){
  for(const sheet of sheets(report))assert.ok(text.includes(sheet.heading));
  assert.match(text,/ref-123/);
  assert.match(text,/Withheld/);
  assert.doesNotMatch(text,/Private officer|Private notes|undefined|NaN/);
 }
 assert.match(csv,/2027-01-31 to 2027-03-02/);
 assert.match(csv,/"' =SUM/);
 assert.match(csv,/"'@Region"/);
 assert.doesNotMatch(html,/<script>/i);
 assert.match(html,/&lt;script&gt;/);
});
test("exports require an issued reference and use explicit draft status",()=>{
 for(const fn of [printable,regulatoryCSV]){
  assert.throws(()=>fn({...report,reference:undefined}));
  assert.throws(()=>fn({...report,status:"submitted"}));
 }
});
test("withheld regional data stays distinct from an empty region list",()=>{
 const hidden=sheets({...report,regions:null}).at(-1);
 assert.equal(hidden.rows[0][0],"Withheld");
 assert.equal(sheets({...report,regions:[]}).at(-1).rows.length,0);
});
