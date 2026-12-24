import {notFound,redirect} from 'next/navigation';
import {authorityEnrolmentEnabled} from '@/lib/authority-enrolment/feature';
import {getServerAuthClient} from '@/lib/auth/serverRouteAuth';
import StaffMfa from '../office/staff-mfa';
export const dynamic='force-dynamic';
export const metadata={title:'Second review rehearsal',robots:{index:false,follow:false}};
type Option={source:string;run:number;eligible:boolean};
type Row={source:string;version:number;run:number;seq:number;state:string;independent:boolean;alternate:string;options:Option[]};
const targets=[{"source_id":"US-HI-FILING-KB","version":1,"run_id":249,"id":8,"alternate":"US-HI-ASSURANCE-KB","checked_run":248},{"source_id":"US-WI-KB","version":2,"run_id":245,"id":15,"alternate":"US-WI-DPI-FAQ-P22","checked_run":244}];
function evaluate(rows:Row[],t:typeof targets[number]){
 const row=rows.find(x=>x.source===t.source_id);
 if(!row||row.version!==t.version||row.run!==t.run_id||row.seq!==t.id||row.state!=='Awaiting second reviewer')return 'Refresh evidence before reviewing';
 if(row.independent!==true)return 'Blocked for the nominating account';
 if(row.alternate!==t.alternate||!row.options.some(o=>o.source===t.alternate&&o.run===t.checked_run&&o.eligible===true))return 'Candidate unavailable or changed';
 return 'Distinct account and eligible candidate confirmed';
}
export default async function Page(){
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='fix/governance-conditions-2412'||process.env.NEXT_PUBLIC_SUPABASE_URL!=='https://owvxggviughmpursepof.supabase.co'||!authorityEnrolmentEnabled())notFound();
 const db=await getServerAuthClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/login?next=%2Fauthority-service%2Foffice');
 if(!['sean@mylearna.com','sean+legislative-review@mylearna.com'].includes(user.email??''))notFound();
 const {data,error}=await db.rpc('authority_surveillance',{p_authority_id:'3721f0fa-2ee7-4203-882e-0e119ea89c24',p_data:{}});
 if(error?.code==='42501')return <main><h1>Verify your staging reviewer account</h1><StaffMfa/></main>;
 if(error||!Array.isArray(data?.recovery))notFound();
 return <main style={{maxWidth:840,padding:32,margin:'auto',background:'white',color:'#153748'}}>
 <h1>Second review rehearsal</h1><p>Fictional staging authority · Read only</p>
 <p>Both accounts share one operator. No legal approval or replacement is recorded here.</p>
 {targets.map(t=><section key={t.id}><h2>{t.source_id}</h2><p>Candidate {t.alternate}</p><strong>{evaluate(data.recovery,t)}</strong></section>)}</main>
}
