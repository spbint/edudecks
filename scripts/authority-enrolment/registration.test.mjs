import test from "node:test";
import assert from "node:assert/strict";
import {actions,status,reminders,dateLabel} from "../../app/authority-service/registration.ts";
const open={version:0,invited:false};
const pending={...open,version:1,pending:"apply"};
const active={...open,version:2,outcome:"conditional",expiry:"2028-02-29"};
test("an unclaimed invitation has no registration actions",()=>{
 for(const role of ["officer","guardian","registrar"])assert.deepEqual(actions({...open,invited:true},role),[]);
});
test("only guardian applies and only registrar decides",()=>{
 assert.deepEqual(actions(open,"guardian"),["apply"]);
 assert.deepEqual(actions(pending,"guardian"),[]);
 assert.deepEqual(actions(pending,"officer"),["intervene"]);
 assert.deepEqual(actions(pending,"registrar"),["intervene","approve","conditional"]);
});
test("intervention temporarily blocks a decision until resolved",()=>{
 const waiting={...pending,intervention:"intervene",deadline:"2027-01-02"};
 assert.deepEqual(actions(waiting,"registrar"),["resolve"]);
 assert.deepEqual(actions(waiting,"guardian"),["respond"]);
 assert.deepEqual(reminders(waiting,"2027-01-02"),["Action due today"]);
 assert.deepEqual(reminders(waiting,"2027-01-03"),["Action overdue"]);
 assert.deepEqual(reminders({...waiting,intervention:"respond"},"2027-01-03"),["Response to review"]);
});
test("inclusive expiry and thirty-day warning work across leap day",()=>{
 assert.deepEqual(reminders(active,"2028-01-29"),[]);
 assert.deepEqual(reminders(active,"2028-01-30"),["Expires in 30 days"]);
 assert.deepEqual(reminders(active,"2028-02-28"),["Expires in 1 day"]);
 assert.deepEqual(reminders(active,"2028-02-29"),["Expires today"]);
 assert.equal(status(active,"2028-02-29"),"Conditional");
 assert.equal(status(active,"2028-03-01"),"Expired");
 assert.equal(dateLabel("2028-02-29"),"29 February 2028");
});
test("renewal preserves prior status and prevents duplicate requests",()=>{
 assert.deepEqual(actions(active,"guardian"),["renew"]);
 const renewal={...active,pending:"renew"};
 assert.equal(status(renewal,"2028-02-01"),"Conditional · Renewal pending");
 assert.equal(status(renewal,"2028-03-01"),"Expired · Renewal pending");
 assert.deepEqual(actions(renewal,"guardian"),[]);
});
