import type { ReactNode } from "react";
import MyLearnaIdentity from "@/app/components/MyLearnaIdentity";
import s from "./governance.module.css";

const paths = {
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  shield: "M12 2 3.5 5v6c0 5 3.5 9 8.5 11 5-2 8.5-6 8.5-11V5z M8.5 12l2.5 2.5 4.5-5",
  office: "M2 21h20 M4 21V7l8-4 8 4v14 M10 21v-6h4v6 M8 10h1m6 0h1",
  reviews: "M9 5H5v16h14V5h-4 M9 3h6v4H9z M8.5 14l2.5 2.5 5-5",
  book: "M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14",
  files: "M3 20V4h7l2 3h9v13z M3 10h18",
  register: "M15 21v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 12h6m-3-3v6",
  arrow: "M4 12h16m-7-7 7 7-7 7",
};
export function DeskIcon({ name }: { name: keyof typeof paths }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}

export function GovernanceFrame({children, signedIn = false, wide = false, shared = false}:{
  children: ReactNode; signedIn?: boolean; wide?: boolean; shared?: boolean;
}) {
  return <div data-ml-ui={shared ? "signin" : "governance"} className={s.frame}>
    <header className={s.header}>
      {shared ? <a href="/" aria-label="MyLearna home"><MyLearnaIdentity descriptor={false}/></a> :
        <><MyLearnaIdentity descriptor="Governance" /><span className={s.trial}>Private pilot</span></>}
      {shared && !signedIn && <a href="/contact" rel="noreferrer">Get help</a>}
      {signedIn && <a href="/sign-out">Sign out</a>}
    </header>
    <main className={wide ? s.wide : s.main}>{children}</main>
  </div>;
}

export function EntryPanel({icon, label, children}:{
  icon:"mail"|"shield"|"office"; label:string; children:ReactNode;
}) {
  return <section className={s.panel}>
    <div className={s.eyebrow}><span><DeskIcon name={icon}/></span>{label}</div>
    {children}
  </section>;
}

export function GovernanceLoading({message="Opening your workspace…", shared=false}:{message?:string; shared?:boolean}) {
  return <GovernanceFrame shared={shared}><p className={s.loading} role="status">{message}</p></GovernanceFrame>;
}
