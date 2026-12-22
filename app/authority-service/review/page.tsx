import {coverage} from "./Requirements";
import {summariseRoster} from "../overview";
import {cookies} from "next/headers";
import WorkspacePicker from "../WorkspacePicker";
import {reviewScope,selectedAuthority,runScopedReview,type Authority} from "../workspace";
import { notFound, redirect } from "next/navigation";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { getServerAuthClient } from "@/lib/auth/serverRouteAuth";
import { reviewBackend } from "@/lib/authority-enrolment/review-backend";
import ReviewDesk from "./ReviewDesk";

export const metadata = { title: "Evidence review | MyLearna Governance", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function Reviews({searchParams}:{searchParams:Promise<{authority?:string}>}) {
  if (!authorityEnrolmentEnabled() || !reviewBackend) notFound();
  const client = await getServerAuthClient();
  const {data:{user}} = await client.auth.getUser();
  if (!user) redirect("/authority-service/access");
  const {data,error} = await client.rpc("authority_my_workspaces");
  if (error || !data) return <main>Unable to check your review access. <a href="/authority-service/access">Return to sign-in</a></main>;
  if (data.staff_mfa_required) redirect("/authority-service/office");
  if (!data.authorities?.length && !data.guardian_enrolments?.length) notFound();
  const authorities:Authority[]=data.authorities;
  const family=Boolean(data.guardian_enrolments?.length);
  const requested=(await searchParams).authority;
  const userId=user.id;
  const saved=(await cookies()).get("governance-office-"+userId)?.value;
  const personal=family && (requested==="family" || (!authorities.length && requested===undefined));
  const active=personal?undefined:selectedAuthority(authorities,requested,saved);
  if (!personal && !active) {
    if (requested!==undefined) notFound();
    return <main><h1>MyLearna Governance</h1>
      <WorkspacePicker authorities={authorities} userId={userId} family={family}/>
      <a href="/sign-out">Sign out</a></main>;
  }
  const authority=active?.id??null;
  const offices=active ? await client.rpc("authority_admin_offices") : null;
  const office=offices?.data?.find((o:{id:string})=>o.id===authority);
  const frameworks=authority?await client.rpc("authority_framework",{p_authority_id:authority}):null;
  const registrar=active?.is_registrar===true;
  const role=personal?"Guardian":office?.admin?"Administrator":registrar?"Registrar":office?"Supervisor":"Officer";

  // Next encrypts the captured workspace and identity. Re-check both on every request.
  async function reviewAction(op:string,args:Record<string,unknown>) {
    "use server";
    const denied={data:null,error:{code:"42501"}};
    if (!authorityEnrolmentEnabled() || !reviewBackend) return denied;
    const db=await getServerAuthClient();
    const actor=await db.auth.getUser();
    if (actor.error || actor.data.user?.id!==userId) return denied;
    const membership=await db.rpc("authority_my_workspaces");
    if (membership.error || !membership.data) return denied;
    if(op==="evidence-map"||op==="share-map"||op==="portfolio-draft"){
      const scope=reviewScope(membership.data,authority);
      if(authority||scope?.role!=="guardian"||typeof args.id!=="string"||!scope.ids.has(args.id))return denied;
      if(op==="portfolio-draft"){
        if(args.mode!=="save"&&args.mode!=="discard")return denied;
        const result=await db.rpc("authority_portfolio_draft",{p_id:args.id,p_mode:args.mode,
          p_token:args.token,p_stamp:args.stamp??null,p_body:args.body??{}});
        return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
      }
      if(op==="share-map"){
        if(args.confirm!==true)return denied;
        const result=await db.rpc("authority_share_saved_map",{p_stamp:args.stamp??null,p_id:args.id,p_token:args.token,
          p_key:args.key,p_sources:args.sources,p_statement:args.statement,p_samples:args.samples});
        return result.error?{data:null,error:{code:result.error.code}}:{data:{version:result.data.version},error:null};
      }
      const {data:context,error}=await db.rpc("authority_evidence_context",{p_id:args.id});
      if(error||!context)return denied;
      if(context.linked===false)return {data:{linked:false},error:null};
      if(context.review?.id!==args.id||context.review.role!=="guardian"||!context.child)return denied;
      const samples=await db.rpc("authority_review_samples",{p_enrolment_id:args.id,p_learner_id:context.child});
      if(samples.error||!Array.isArray(samples.data))return denied;
      const draft=await db.rpc("authority_portfolio_draft",{p_id:args.id,p_mode:"read",
        p_stamp:null,p_token:context.token,p_body:{}});
      if(draft.error||!draft.data)return denied;
      return {data:{linked:true,draft:draft.data,review:context.review,guide:context.guide,today:context.today,
        prior:context.prior,token:context.token,entries:samples.data},error:null};
    }
    if(op==="family-check"){
      const scope=reviewScope(membership.data,authority);
      if(authority||scope?.role!=="guardian"||typeof args.id!=="string"||!scope.ids.has(args.id))return denied;
      const params={p_enrolment_id:args.id};
      const review=await db.rpc("authority_review_read",params);
      const record=review.data;
      if(review.error||record?.role!=="guardian"||(record.id!=null&&record.id!==args.id)||!Array.isArray(record.events))return denied;
      const links=await db.rpc("authority_review_learners",params);
      if(links.error||!Array.isArray(links.data)||links.data.length>1)return denied;
      return {data:{id:args.id,linked:links.data.length===1,rows:coverage(record),version:record.version},error:null};
    }
    if(op==="family"){
      const scope=reviewScope(membership.data,authority);
      if(authority||scope?.role!=="guardian")return denied;
      const result=await db.rpc("authority_family_dashboard");
      if(result.error||result.data?.role!=="guardian"||!Array.isArray(result.data.items)||
         !result.data.items.every((row:{file:{id:string}})=>scope.ids.has(row.file.id)))return denied;
      return {data:result.data,error:null};
    }
    if(op==="pathways"){
      const m=membership.data;
      if(m.staff_mfa_required!==false||(authority?!m.authorities?.some((o:Authority)=>o.id===authority):!m.guardian_enrolments?.length))return denied;
      const result=await db.rpc("authority_pathways",{p_authority_id:authority,p_id:args.id??null,p_command:args.command??"list",p_data:args.data??{}});
      return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
    }
    if(op==="configuration"){
      const m=membership.data;
      if(!authority||m.staff_mfa_required!==false||!m.authorities?.some((o:Authority)=>o.id===authority))return denied;
      const result=await db.rpc("authority_configuration",{p_authority_id:authority,p_command:args.command,p_data:args.data??{}});
      return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
    }
    if(op==="rules"||op==="legislation"||op==="changes"||op==="surveillance"||op==="knowledge"||op==="harmonise"){
      const m=membership.data;
      if(!authority||m.staff_mfa_required!==false||!m.authorities?.some((o:Authority)=>o.id===authority&&o.is_registrar===true))return denied;
      if(op==="harmonise"){
        const result=await db.rpc("authority_harmonisation",{p_authority_id:authority,p_data:args.data??{}});
        return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
      }
      if(op==="knowledge"){
        const result=await db.rpc("authority_knowledge",{p_authority_id:authority,p_data:args.data??{}});
        return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
      }
      if(op==="surveillance"){
        const result=await db.rpc("authority_surveillance",{p_authority_id:authority,p_data:args.data??{}});
        return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
      }
      if(op==="changes"){
        const result=await db.rpc("authority_changes",{p_authority_id:authority,p_command:args.command??"list",p_data:args.data??{}});
        return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
      }
      if(op==="legislation"){
        const result=await db.rpc("authority_legislative_change",{p_authority_id:authority,p_expected:args.expected,
          p_operation:args.operation,p_jurisdiction:args.code??null,p_source_id:args.source??null,p_version:args.version??null});
        return result.error?denied:{data:result.data,error:null};
      }
      const result=await db.rpc("authority_rule_preview",{p_authority_id:authority,p_command:args.command,
        p_profile:args.profile??null,p_revision:args.revision??null,p_day:args.day??null,p_inputs:args.inputs??{}});
      return result.error?denied:{data:result.data,error:null};
    }
    if(op==="executive"){
      const m=membership.data;
      const authorised=(id:string)=>m.authorities?.some((o:Authority)=>o.id===id&&o.is_registrar===true);
      if(!authority||m.staff_mfa_required!==false||!authorised(authority))return denied;
      const format=args.format??"view";
      const peer=args.compare;
      if(!["view","csv","print"].includes(String(format))||
        (peer!==undefined&&(format!=="view"||typeof peer!=="string"||peer===authority||!authorised(peer))))return denied;
      const result=await db.rpc("authority_executive",{p_authority_id:peer??authority,p_format:format});
      if(result.error||!result.data)return denied;
      const {authority:name,jurisdiction,summary,today}=result.data;
      return {data:peer?{authority:name,jurisdiction,summary,today}:result.data,error:null};
    }
    if(op==="monitoring"){
      const m=membership.data;
      const current=m.authorities?.find((o:Authority)=>o.id===authority);
      if(!authority||!current||m.staff_mfa_required!==false||
        (["settings","allocate"].includes(String(args.command))&&!current.is_registrar))return denied;
      const result=await db.rpc("authority_monitoring",{p_authority_id:authority,
        p_command:args.command??"list",p_id:args.id??null,p_data:args.data??{}});
      return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
    }
    if(op==="workflow"){
      const m=membership.data;
      const current=m.authorities?.find((o:Authority)=>o.id===authority);
      if(!authority||!current||m.staff_mfa_required!==false||(args.settings&&!current.is_registrar))return denied;
      const result=await db.rpc("authority_workflow",{p_authority_id:authority,
        p_expected:args.expected??null,p_settings:args.settings??null});
      return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
    }
    if(op==="case_record"){
      if(!authority||typeof args.id!=="string"||!reviewScope(membership.data,authority)?.ids.has(args.id))return denied;
      const result=await db.rpc("authority_case_record",{p_authority_id:authority,p_id:args.id});
      return result.error||result.data?.id!==args.id?denied:{data:result.data,error:null};
    }
    if(op==="correspondence"){
      const m=membership.data;
      if(m.staff_mfa_required!==false || (authority
        ? !m.authorities?.some((o:Authority)=>o.id===authority)
        : !m.guardian_enrolments?.length))return denied;
      const result=await db.rpc("authority_correspondence",{p_authority_id:authority,p_id:args.id??null,
        p_command:args.command??"list",p_data:args.details??{}});
      return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
    }
    if(op==="visits"){
      if(!authority||membership.data.staff_mfa_required!==false||
         !membership.data.authorities?.some((o:Authority)=>o.id===authority))return denied;
      const result=await db.rpc("authority_visits",{p_authority_id:authority,p_id:args.id??null,
        p_action:args.command??"list",p_expected:args.version??null,p_data:args.details??{}});
      if(result.error)return {data:null,error:{code:result.error.code}};
      return {data:result.data,error:null};
    }
    if(op==="registration"){
      const m=membership.data;
      if(m.staff_mfa_required!==false || (authority
        ? !m.authorities?.some((o:Authority)=>o.id===authority)
        : !m.guardian_enrolments?.length))return denied;
      const result=await db.rpc("authority_registration",{
        p_authority_id:authority,p_id:args.id??null,p_action:args.command,
        p_expected:args.version??null,p_date:args.date??null,p_message:args.message??null,
        p_conditions:args.conditions??null
      });
      return result.error?denied:{data:result.data,error:null};
    }
    if(op==="publish"||op==="retire"){
      if(!authority || membership.data.staff_mfa_required!==false ||
        !membership.data.authorities?.some((o:Authority)=>o.id===authority))return denied;
      const result=await db.rpc("authority_framework",{p_authority_id:authority,p_command:op,
        p_expected:args.version,p_policy:args.policy});
      return result.error?denied:{data:result.data,error:null};
    }
    if(op==="overview"||op==="reporting"||op==="assurance"){
      if(!authority || membership.data.staff_mfa_required!==false ||
        !membership.data.authorities?.some((o:Authority)=>o.id===authority&&o.is_registrar===true))return denied;
      if(op==="reporting"||op==="assurance"){
        const report=await db.rpc(op==="assurance"?"authority_assurance":"authority_reporting",{p_authority_id:authority});
        return report.error||!report.data?denied:{data:report.data,error:null};
      }
      const roster=await db.rpc("authority_review_roster",{p_authority_id:authority});
      if(roster.error||!roster.data)return denied;
      return {data:summariseRoster(roster.data),error:null};
    }
    return runScopedReview(membership.data,authority,op,args,async(name,values)=>{
      const result=await db.rpc(name,values);
      return result.error?{data:null,error:{code:result.error.code}}:{data:result.data,error:null};
    });
  }
  return <ReviewDesk peers={authorities.filter(o=>o.is_registrar&&o.id!==authority)} registrations key={userId+":"+authority} userId={userId} office={!!active}
    frameworks={Array.isArray(frameworks?.data)?frameworks.data:null} authority={active} registrar={registrar} offices={office?[office]:[]} reviewAction={reviewAction}
    picker={<WorkspacePicker authorities={authorities} selected={active?.id} userId={userId} family={family&&!!authorities.length} role={role}/>}/>;
}
