// Node 24, no account or database needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {familyReturnPath} from "../../lib/auth/familyReturnPath.ts";
const proxy=readFileSync(new URL("../../proxy.ts",import.meta.url),"utf8");
for(const name of ["day","capture","portfolio","reports","calendar","pathways","skills","settings","profile","community","outputs","programs","assessments"]){
 const path="/my-"+name;
 assert.ok(proxy.includes(JSON.stringify(path)),path);
 assert.equal(familyReturnPath(path),path);
 assert.equal(familyReturnPath(path+"?note=private&email=omit&token=omit"),path);
}
assert.equal(familyReturnPath("/my-pathways?learner_id=A&pathwayStepId=english%3A%3Aletters&token=omit"),"/my-pathways?learnerId=A&pathwayStepId=english%3A%3Aletters");
assert.equal(familyReturnPath("/my-capture?mode=quick&learnerId=B&note=private"),"/my-capture?learner_id=B&mode=quick");
for(const input of [null,"/my-portfolio?learner_id=A&learnerId=B","/login","/authority-service","/my-capture#fragment","/unknown"])assert.equal(familyReturnPath(input),"/my-day");
console.log("13 routes and return context checks passed");
