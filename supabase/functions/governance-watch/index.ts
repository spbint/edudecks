import {evidence} from "./evidence.mjs";
import {inspect} from "./monitor.mjs";
// Module-local runtime declaration keeps the Next build independent of the Edge SDK.
declare const Deno:{env:{get:(key:string)=>string|undefined};serve:(handler:(req:Request)=>Promise<Response>)=>unknown};

async function rpc(name:string,args:unknown){
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const response=await fetch(Deno.env.get("SUPABASE_URL")+"/rest/v1/rpc/authority_watch_"+name,{
  method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(args)
 });
 if(!response.ok)throw Error(name+" "+response.status);
 return response.json();
}
// No caller-provided URL, identity, database credentials or results. Consume each short-lived ticket once.
Deno.serve(async(req:Request)=>{
 const ticket=req.headers.get("x-watch-ticket");
 if(req.method!=="POST"||!ticket||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(ticket))return new Response(null,{status:403});
 const job=await rpc("claim",{p_ticket:ticket}).catch(()=>null);
 if(!job)return new Response(null,{status:403});
 if(!job.sources?.length)return Response.json({saved:0});
 // Refill each of six slots as soon as a source finishes, including uneven batches.
 const rows:Awaited<ReturnType<typeof inspect>>[]=[];
 const diagnostics=Deno.env.get("SUPABASE_URL")==="https://owvxggviughmpursepof.supabase.co"
  ? evidence(job.sources).catch(()=>[]) : Promise.resolve([]);
 let next=0;
 await Promise.all(Array.from({length:Math.min(job.sources.length,6)},async()=>{
  while(next<job.sources.length){
   const index=next++;
   rows[index]=await inspect(job.sources[index]);
  }
 }));
 const saved=await rpc("record",{p_run:job.run,p_rows:rows});
 return Response.json({saved,run:job.run,candidates:await diagnostics},{status:saved===rows.length?200:500});
});
