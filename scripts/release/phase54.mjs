// Offline release checks. Exercise actual route handling and the full registered curriculum.
import assert from "node:assert/strict";
import {build} from "esbuild";
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),loader:"ts",contents:`
export {privateLearningPath} from "./lib/clean/privateLearningPath";
export {familyReturnPath} from "./lib/auth/familyReturnPath";
export {getAllPathwaySteps,parsePathwayStepId,getPathwayStepById} from "./lib/clean/pathways/pathwayStepRegistry";
export {NUMBER_PATHWAY_STAGES,getNumberPathwayStepGuidance} from "./lib/clean/pathways/mathematicsNumberPrototype";
`},alias:{"@":process.cwd()},bundle:true,platform:"node",format:"esm",write:false});
const x=await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"));
for(const path of ["my-day","my-capture","my-pathways","my-portfolio","my-reports","my-calendar","my-skills","my-settings","my-profile"]){
 assert.equal(x.familyReturnPath("/"+path),"/"+path);
}
assert.equal(x.familyReturnPath("/my-pathways?learner_id=A&pathwayStepId=english%3A%3Aletters&token=omit"),"/my-pathways?learnerId=A&pathwayStepId=english%3A%3Aletters");
assert.equal(x.familyReturnPath("/my-capture?mode=quick&learnerId=B&note=private"),"/my-capture?learner_id=B&mode=quick");
for(const raw of [null,"//example.test","/my-reports?learnerId=B&learner_id=A","/my-capture#fragment","/login","/my-day/../my-reports","/authority-service","https://example.test"])assert.equal(x.familyReturnPath(raw),"/my-day");
const steps=x.getAllPathwaySteps();
assert(steps.length>=806);
assert.equal(new Set(steps.map(s=>s.id)).size,steps.length);
for(const s of steps){
 assert(s.stepTitle.trim()&&s.stepDescription.trim()&&s.subjectTitle.trim()&&s.stageTitle.trim()&&s.strandTitle.trim(),s.id);
 assert(x.parsePathwayStepId(s.id),s.id);
 assert.equal(x.getPathwayStepById(s.subjectKey,s.strandKey,s.stageKey,s.stepKey)?.id,s.id);
}
const numbers=x.NUMBER_PATHWAY_STAGES.flatMap(stage=>stage.steps);
assert.equal(numbers.length,60);
for(const step of numbers){
 const guidance=x.getNumberPathwayStepGuidance(step);
 assert(step.guidanceCategory,step.title);
 assert(guidance.successCriteria.length&&guidance.evidenceExamples.length&&guidance.practiceActivity.trim()&&guidance.assessmentCheck.trim(),step.title);
}
assert.match(x.getNumberPathwayStepGuidance(numbers[0]).skillFocus,/at a glance/);
assert.equal(numbers[3].guidanceCategory,"counting-early-number");
assert.equal(numbers[6].guidanceCategory,"counting-early-number");
assert.equal(numbers[44].guidanceCategory,"ratio-proportional-thinking");
console.log("PASS 9 return routes, filtered context, "+steps.length+" unique curriculum steps in "+new Set(steps.map(s=>s.subjectKey)).size+" subjects, "+numbers.length+" explicit number guidance records");

for(const p of ["/login","/auth/callback","/learning-preview","/authority-service/review","/my-learna","/my-day","/clean-my-portfolio","/my-reports","/my-capture","/my-pathways","/my-calendar",null]){
 assert(x.privateLearningPath(p),p);
}
for(const p of ["/","/pricing","/about"])assert(!x.privateLearningPath(p));
console.log("PASS private and public analytics boundaries");
