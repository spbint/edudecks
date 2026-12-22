import s from "./family.module.css";

export default function FamilyNav({portfolio=false}:{portfolio?:boolean}){
 return <nav aria-label="Family workspace" className={s.nav}>
  <a aria-current={!portfolio?"page":undefined} href="/authority-service/family-test">Family planner</a>
  <a aria-current={portfolio?"page":undefined} href="/authority-service/family-test/portfolio">Learning portfolio</a>
 </nav>;
}
