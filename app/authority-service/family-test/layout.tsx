import type {ReactNode} from "react";
export const dynamic="force-dynamic";
export const metadata={title:"Family testing | MyLearna",robots:{index:false,follow:false}};
export default function FamilyTest({children}:{children:ReactNode}){
 return <>
  <nav aria-label="Family test pages" style={{background:"#143b44",color:"white",fontFamily:"system-ui",padding:"16px 5%"}}>
   <div style={{maxWidth:960,margin:"auto",display:"flex",flexWrap:"wrap",gap:"12px 24px",alignItems:"center"}}>
    <strong style={{marginRight:"auto"}}>MyLearna · Fictional data only</strong>
    <a style={{color:"white",textDecoration:"underline"}} href="/authority-service/family-test">Family planner</a>
    <a style={{color:"white",textDecoration:"underline"}} href="/authority-service/family-test/portfolio">Learning portfolio</a>
   </div>
  </nav>
  {children}
 </>;
}
