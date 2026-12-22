import {notFound,redirect} from "next/navigation";
import {authorityEnrolmentEnabled} from "@/lib/authority-enrolment/feature";
import {getServerAuthClient} from "@/lib/auth/serverRouteAuth";
import {reviewBackend} from "@/lib/authority-enrolment/review-backend";
import StaffMfa from "../office/staff-mfa";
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
  const result=await client.rpc("authority_tas_cases",{p_id:id,p_action:action,p_expected:expected,p_details:details});
  return result.error?{error:result.error.code,data:null}:{error:null,data:result.data};
 }
 const queue=await run(null,"list",null,{});
 if(queue.data?.mfa)return <main><h1>Verify your Tasmania workspace</h1><StaffMfa/></main>;
 return <Casework key={actor} run={run} initial={queue.data?.items??null}/>;
}
