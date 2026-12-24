import {notFound,redirect} from 'next/navigation';
import {authorityEnrolmentEnabled} from '@/lib/authority-enrolment/feature';
import {getServerAuthClient} from '@/lib/auth/serverRouteAuth';
import {revalidatePath} from 'next/cache';
export const dynamic='force-dynamic';
export const maxDuration=60;
export const metadata={title:'Source review rehearsal',robots:{index:false,follow:false}};
const org='3721f0fa-2ee7-4203-882e-0e119ea89c24';
const path='/authority-service/source-rehearsal';
const tasks=[
 {
  "id": "AU-ACT-KB",
  "j": "AU-ACT",
  "run": 245,
  "v": 2,
  "action": "escalate",
  "reason": "Public text retrieved. Compare reporting instructions with the rule, then use manual review while the scheduled check returns 403."
 },
 {
  "id": "AU-NT-KB",
  "j": "AU-NT",
  "run": 247,
  "v": 2,
  "action": "escalate",
  "reason": "Public text retrieved. Verify the application and attachment list. The Act alone cannot stand in for these instructions."
 },
 {
  "id": "AU-NT-PROGRAM-KB",
  "j": "AU-NT",
  "run": 248,
  "v": 1,
  "action": "escalate",
  "reason": "Public text retrieved. Compare program requirements with the tracked edition. Preserve the separate application record."
 },
 {
  "id": "AU-QLD-ASSURANCE-KB",
  "j": "AU-QLD",
  "run": 249,
  "v": 1,
  "action": "review only",
  "reason": "Compare runs 58 and 249. Captured text matched after removing zero-width spaces, normalising apostrophes and whitespace, and separating the final update date. Review links separately."
 },
 {
  "id": "AU-SA-KB",
  "j": "AU-SA",
  "run": 246,
  "v": 2,
  "action": "escalate",
  "reason": "Public text retrieved. Check the application route separately from the SA planning page."
 },
 {
  "id": "AU-SA-PLAN-KB",
  "j": "AU-SA",
  "run": 247,
  "v": 1,
  "action": "review only",
  "reason": "Only the print date changed. Last updated text was unchanged. Review the isolated metadata difference."
 },
 {
  "id": "AU-TAS-ASSURANCE-KB",
  "j": "AU-TAS",
  "run": 248,
  "v": 1,
  "action": "escalate",
  "reason": "Obtain a current copy of the new registration guide. Retain the guide gap. A blank application form is a different document."
 },
 {
  "id": "GB-NIR-KB",
  "j": "GB-NIR",
  "run": 246,
  "v": 2,
  "action": "escalate",
  "reason": "Publisher listing found. Verify the complete current guidance and any linked documents before recording a manual check."
 },
 {
  "id": "US-CA-KB",
  "j": "US-CA",
  "run": 247,
  "v": 2,
  "action": "review only",
  "reason": "Trending navigation order and review date formatting changed. Check link destinations separately from the visible text."
 },
 {
  "id": "US-CA-ROUTE-KB",
  "j": "US-CA",
  "run": 248,
  "v": 1,
  "action": "review only",
  "reason": "Trending navigation order changed. Check destination links before dismissing the alert."
 },
 {
  "id": "US-CT-ROUTE-KB",
  "j": "US-CT",
  "run": 246,
  "v": 1,
  "action": "review only",
  "reason": "The primary document, mirror and Linux probe had identical SHA-256 fingerprints. Independently verify commencement, deadlines and exceptions before accepting the first baseline."
 },
 {
  "id": "US-DE-KB",
  "j": "US-DE",
  "run": 245,
  "v": 2,
  "action": "escalate",
  "reason": "Annual reporting page indexed. Verify the current attendance and enrolment instructions separately."
 },
 {
  "id": "US-HI-FILING-KB",
  "j": "US-HI",
  "run": 249,
  "v": 1,
  "action": "nominate",
  "reason": "Compare the department FAQ candidate against the missing FAQ. Monitor reached the candidate, but independent runner access varied. Nomination and a separate reviewer are required.",
  "alternate": "US-HI-ASSURANCE-KB",
  "checked": 248
 },
 {
  "id": "US-MS-KB",
  "j": "US-MS",
  "run": 248,
  "v": 2,
  "action": "escalate",
  "reason": "Two Windows runs returned identical bytes for both publisher hostnames. Review the annual certificate separately. Primary delivery still fails."
 },
 {
  "id": "US-NY-9",
  "j": "US-NY",
  "run": 244,
  "v": 1,
  "action": "escalate",
  "reason": "Windows retrieval succeeded twice. Raw data differs from earlier secondary observations. Confirm current state text and revision history before any rule changes."
 },
 {
  "id": "US-NY-QA-KB",
  "j": "US-NY",
  "run": 247,
  "v": 1,
  "action": "escalate",
  "reason": "Two matching Windows captures. Compare answers against the regulation and earlier material. Do not use New York City guidance as a statewide substitute."
 },
 {
  "id": "US-TN-KB",
  "j": "US-TN",
  "run": 249,
  "v": 2,
  "action": "escalate",
  "reason": "Confirm the department FAQ edition. Search found another department-hosted copy but current equivalence is unresolved."
 },
 {
  "id": "US-TN-ROUTE-KB",
  "j": "US-TN",
  "run": 245,
  "v": 1,
  "action": "escalate",
  "reason": "The notice form is indexed. Authenticate the current edition and compare required fields. Six of the last ten primary attempts succeeded."
 },
 {
  "id": "US-VA-KB",
  "j": "US-VA",
  "run": 248,
  "v": 2,
  "action": "review only",
  "reason": "Heading date changed between 234 and 248. Review the earlier conflicting page title in 144 and 150 separately."
 },
 {
  "id": "US-WI-FILING-KB",
  "j": "US-WI",
  "run": 248,
  "v": 1,
  "action": "escalate",
  "reason": "Both runners returned 404. The operational portal handles filing. Obtain a current sample or review a replacement for the program criteria."
 },
 {
  "id": "US-WI-KB",
  "j": "US-WI",
  "run": 245,
  "v": 2,
  "action": "nominate",
  "reason": "The department DOCX matches the monitored candidate fingerprint. Nominated for independent scope and edition comparison with the missing FAQ. No substitution authorised.",
  "alternate": "US-WI-DPI-FAQ-P22",
  "checked": 244
 },
 {
  "id": "US-WV-ASSURANCE-KB",
  "j": "US-WV",
  "run": 247,
  "v": 1,
  "action": "review only",
  "reason": "The fingerprint changed. Dated page furniture is present. Compare full PDF editions before dismissal because only prior fingerprints are stored."
 },
 {
  "id": "US-WV-KB",
  "j": "US-WV",
  "run": 248,
  "v": 2,
  "action": "review only",
  "reason": "Only the page loading duration changed in the latest captured text. This does not resolve the separate PDF alert."
 }
];
const regions=Array.from(new Set(tasks.map(t=>t.j)));
async function session(){
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='fix/governance-conditions-2412'||process.env.NEXT_PUBLIC_SUPABASE_URL!=='https://owvxggviughmpursepof.supabase.co'||!authorityEnrolmentEnabled())notFound();
 const db=await getServerAuthClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/authority-service/access');
 if(user.email!=='sean@mylearna.com')notFound();
 return db;
}
async function read(){
 const db=await session();
 const {data,error}=await db.rpc('authority_surveillance',{p_authority_id:org,p_data:{}});
 if(error||!data)notFound();
 return {db,data};
}
export default async function Page(){
 const {data}=await read();
 const initial=Number(data.register);
 async function processQueue(){
  'use server';
  const {db,data:live}=await read();
  let seq=Number(live.register);
  if(seq!==initial||seq>16||live.region!==(regions[seq-1]??null))return;
  for(let i=Math.max(0,seq-1);i<regions.length;i++){
   const j=regions[i];
   if(i===seq){
    const {error}=await db.rpc('authority_legislative_change',{p_authority_id:org,p_expected:seq,p_operation:'map',p_jurisdiction:j});
    if(error)break;
    seq++;
   }
   for(const t of tasks.filter(x=>x.j===j&&x.action!=='review only')){
    const item=live.recovery.find((x:{source:string})=>x.source===t.id);
    if(!item||item.state!=='Open'||Number(item.seq)!==0||Number(item.run)!==t.run||Number(item.version)!==t.v)continue;
    const {error}=await db.rpc('authority_surveillance',{p_authority_id:org,p_data:{register:seq,source:t.id,run:t.run,version:t.v,seq:0,recovery:t.action,reason:t.reason,alternate:t.alternate,checked:t.checked}});
    if(error){revalidatePath(path);return}
   }
  }
  if(seq===16)await db.rpc('authority_legislative_change',{p_authority_id:org,p_expected:seq,p_operation:'clear'});
  revalidatePath(path);
 }
 return <main style={{maxWidth:960,margin:'auto',padding:32,background:'white',color:'#153748'}}>
 <h1>MyLearna Legislative Review</h1><p>Fictional staging only · Registrar · Register {initial}</p>
 <p>Cycle through 16 jurisdictions and clear the temporary mapping. Nominate two candidates and record 13 internal escalations. Eight records remain for content review. No communications or approvals.</p>
 {initial<=16?<form action={processQueue}><button type="submit">Process staging queue</button></form>:<p>Mapping cycle finished. Check the recorded results below.</p>}
 {tasks.map(t=><section key={t.id}><h2>{t.id} · {t.action}</h2><p>{t.reason}</p><p>{data.recovery.find((x:{source:string})=>x.source===t.id)?.state} {t.alternate}</p></section>)}
 </main>
}
