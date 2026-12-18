import {notFound,redirect} from "next/navigation";
import {authorityEnrolmentEnabled} from "@/lib/authority-enrolment/feature";
import {getServerAuthClient} from "@/lib/auth/serverRouteAuth";
import {reviewBackend} from "@/lib/authority-enrolment/review-backend";
import type {Authority} from "../../workspace";
import Demonstration from "./Demonstration";

export const dynamic="force-dynamic";
export const fetchCache="force-no-store";
export const metadata={title:"Guided demonstration | MyLearna Governance",robots:{index:false,follow:false},referrer:"no-referrer" as const};

export default async function DemoPage(){
 if(!authorityEnrolmentEnabled()||!reviewBackend)notFound();
 const client=await getServerAuthClient();
 const actor=await client.auth.getUser();
 if(actor.error||!actor.data.user)redirect("/authority-service/access");
 const {data,error}=await client.rpc("authority_my_workspaces");
 if(error||!data)notFound();
 if(data.staff_mfa_required!==false)redirect("/authority-service/office");
 if(!data.authorities?.some((a:Authority)=>a.is_registrar===true))notFound();
 // No account, case data or server actions cross into the simulation.
 return <Demonstration/>;
}
