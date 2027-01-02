import type {ReactNode} from "react";
import MyLearnaIdentity from "../../components/MyLearnaIdentity";
import s from "./family.module.css";

export const dynamic="force-dynamic";
export const metadata={title:"MyLearna Governance | Family preview",robots:{index:false,follow:false}};

export default function FamilyTest({children}:{children:ReactNode}){
 return <div className={s.surface} data-ml-ui="family">
  <div className={s.wrap}>
   <header className={s.bar}>
    <a className={s.brand} href="/" aria-label="MyLearna home">
     <MyLearnaIdentity descriptor={false}/>
     <span>Governance</span>
    </a>
    <span className={s.badge}>Fictional family</span>
   </header>
   {children}
  </div>
 </div>;
}
