import {notFound,redirect} from "next/navigation";
import {authorityEnrolmentEnabled} from "@/lib/authority-enrolment/feature";
import {getServerAuthClient} from "@/lib/auth/serverRouteAuth";
import {reviewBackend} from "@/lib/authority-enrolment/review-backend";
import StaffMfa from "../office/staff-mfa";
import Intake from "./Intake";
import Casework from "./Casework";

export const dynamic="force-dynamic";
export const fetchCache="force-no-store";
export const metadata={title:"Tasmania cases | MyLearna Governance",robots:{index:false,follow:false},referrer:"no-referrer" as const};

export default async function TasmaniaCases(){
 if(!authorityEnrolmentEnabled()||!reviewBackend)notFound();
 const db=await getServerAuthClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect("/authority-service/access");
 const actor=user.id;
 async function run(id:string|null,action:string,expected:number|null,details:Record<string,string>){
  "use server";
  const denied={error:"42501",data:null};
  if(!authorityEnrolmentEnabled()||!reviewBackend)return denied;
  const client=await getServerAuthClient();
  const auth=await client.auth.getUser();
  if(auth.error||auth.data.user?.id!==actor)return denied;
  if(action.startsWith("family:")){
   const {operation,stamp,...body}=details;
   const result=await client.rpc("authority_tas_family_draft",{
    p_id:id,p_mode:action.slice(7),p_expected:expected,p_action:operation,p_stamp:stamp||null,p_body:body
   });
   return result.error?{error:result.error.code,data:null}:{error:null,data:result.data};
  }
  const result=await client.rpc("authority_tas_cases",{p_id:id,p_action:action,p_expected:expected,p_details:details});
  return result.error?{error:result.error.code,data:null}:{error:null,data:result.data};
 }
 async function intake(command:string,expected:number|null){
  "use server";
  const denied={error:"42501",data:null};
  if(!authorityEnrolmentEnabled()||!reviewBackend)return denied;
  const client=await getServerAuthClient();
  const auth=await client.auth.getUser();
  if(auth.error||auth.data.user?.id!==actor)return denied;
  const result=await client.rpc("authority_tas_intake",{p_command:command,p_expected:expected});
  return result.error?{error:result.error.code,data:null}:{error:null,data:result.data};
 }
 const [queue,setup]=await Promise.all([run(null,"list",null,{}),intake("status",null)]);
 if(queue.data?.mfa||setup.data?.mfa)return <main><h1>Verify your Tasmania workspace</h1><StaffMfa/></main>;
 return <Casework key={actor} run={run} initial={queue.data?.items??null}>
  {setup.error?<p role="alert">Setup could not be verified. Reload before continuing.</p>:
   setup.data?<Intake initial={setup.data} call={intake}/>:null}
 </Casework>;
}
