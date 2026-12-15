import { createClient } from "@supabase/supabase-js";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { getAuthenticatedRouteUser } from "@/lib/auth/serverRouteAuth";
import { RESEND_API_URL, resolveMylearnaEmailFrom, resolveResendApiKey } from "@/lib/email/resendConfig";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const messages = {
  request:"You have a new evidence request.",
  submit:"A family has submitted evidence for your review.",
  question:"Your review officer has a follow-up question.",
  reply:"A family has replied to your question.",
  record:"Your review outcome is available.",
  reminder:"An evidence deadline is approaching.",
  overdue:"An evidence request is past its due date.",
  escalation:"A review assigned to you is awaiting overdue evidence."
};
type Job={id:string;kind:keyof typeof messages;email:string};
const url="https://www.mylearna.com/authority-service/review";
const status=(code:number)=>new Response(null,{status:code,headers:{"Cache-Control":"private, no-store"}});
async function dispatch(key:string|null){
  const secret=process.env.AUTHORITY_NOTIFICATION_SECRET;
  const publicKey=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const from=resolveMylearnaEmailFrom(),api=resolveResendApiKey();
  if(!publicKey||!secret||!from||!api)return status(503);
  const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,publicKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.rpc("authority_review_mail_job",{p_operation:"dispatch",p_secret:secret,p_id:key});
  if(error||!Array.isArray(data))return status(503);
  let failures=0;
  for(const job of data as Job[]){
    if(!messages[job.kind]||!/^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+$/.test(job.email)){failures++;continue}
    const message=messages[job.kind];
    try{
      const result=await fetch(RESEND_API_URL,{method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000),
        headers:{Authorization:"Bearer "+api,"Content-Type":"application/json","Idempotency-Key":"review-"+job.id},
        body:JSON.stringify({from,to:[job.email],subject:"MyLearna Governance · Review update",
          text:[message,"Sign in to view your review dashboard.",url].join("\n\n"),
          html:'<div style="max-width:520px;margin:auto;font:16px/1.55 Arial,sans-serif;color:#17254c;padding:24px"><strong style="color:#2857db">MyLearna Governance</strong><h1 style="font-size:23px">'+message+'</h1><p>Sign in to view the details securely.</p><p><a style="display:inline-block;background:#214bbd;color:white;padding:12px 18px;border-radius:8px" href="'+url+'">Open review dashboard</a></p></div>'})});
      if(!result.ok||!(await result.json())?.id){failures++;continue}
      const ack=await client.rpc("authority_review_mail_job",{p_operation:"ack",p_secret:secret,p_id:job.id});
      if(ack.error)failures++;
    }catch{failures++}
    if(!key)await new Promise(resolve=>setTimeout(resolve,600));
  }
  return status(failures?503:204);
}
function enabled(){return process.env.VERCEL_ENV==="production"&&authorityEnrolmentEnabled()}
export async function GET(request:Request){
  if(!enabled()||!process.env.CRON_SECRET||request.headers.get("authorization")!=="Bearer "+process.env.CRON_SECRET)return status(403);
  return dispatch(null);
}
export async function POST(request:Request){
  if(!enabled()||!["https://www.mylearna.com","https://mylearna.com"].includes(request.headers.get("origin")??"")||request.headers.get("content-type")!=="application/json")return status(403);
  const key=(await request.json().catch(()=>null))?.key;
  if(typeof key!=="string"||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key))return status(400);
  if(!await getAuthenticatedRouteUser())return status(403);
  return dispatch(key);
}
