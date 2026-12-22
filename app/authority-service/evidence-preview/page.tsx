import {notFound} from "next/navigation";
import {EvidenceWorkbench} from "../review/EvidenceWorkbench";
import publications from "./publications.json";
export const dynamic="force-dynamic";
export const metadata={title:"Evidence workbench | MyLearna Governance",robots:{index:false,follow:false}};
export default function EvidencePreview(){
 if(process.env.VERCEL_ENV!=="preview")notFound();
 return <main style={{background:"var(--ml-canvas)",minHeight:"100vh",padding:"clamp(10px,4vw,48px)"}}>
  <div style={{maxWidth:1150,margin:"0 auto"}}>
   <p style={{color:"var(--ml-heading)",marginBottom:12}}>MyLearna Governance · Public evidence snapshot · Local drafting only</p>
   <EvidenceWorkbench preview={publications}/>
  </div>
 </main>;
}
