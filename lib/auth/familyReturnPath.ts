// The layout also checks the header on requests outside the proxy matcher.
const routes=new Set(["/my-assessments","/my-community","/my-outputs","/my-programs","/my-day","/my-capture","/my-pathways","/my-portfolio","/my-reports","/my-calendar","/my-skills","/my-settings","/my-profile"]);
export function familyReturnPath(raw:string|null){
 if(!raw||raw.length>4096||/[\\#\u0000-\u001f]/.test(raw))return "/my-day";
 const [path,query]=raw.split("?",2);
 if(!routes.has(path))return "/my-day";
 const input=new URLSearchParams(query);
 const result=new URLSearchParams();
 const learners=[...input.getAll("learner_id"),...input.getAll("learnerId")];
 if(learners.length>1&&new Set(learners).size>1)return "/my-day";
 const learner=learners[0];
 if(learner&&!/^[a-zA-Z0-9_-]{1,80}$/.test(learner))return "/my-day";
 if(learner)result.set(path==="/my-pathways"?"learnerId":"learner_id",learner);
 if(path==="/my-pathways")for(const key of ["subject","pathway","stage","pathwayStepId"]){
  const value=input.get(key);
  if(value&&/^[a-zA-Z0-9_:-]{1,500}$/.test(value))result.set(key,value);
 }
 if(path==="/my-capture"&&["quick","chronicle"].includes(input.get("mode")??""))result.set("mode",input.get("mode")!);
 return path+(result.size?"?"+result.toString():"");
}
