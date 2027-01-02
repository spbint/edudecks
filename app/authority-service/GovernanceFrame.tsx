import type { ReactNode } from "react";
import MyLearnaIdentity from "@/app/components/MyLearnaIdentity";
import s from "./governance.module.css";

const paths = {
  menu: "M3 6h18M3 12h18M3 18h18",
  overview:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  workflow:"M4 3h6v6H4z M14 15h6v6h-6z M7 9v9h6 M10 6h7v9",
  reports:"M4 20V9h4v11zm6 0V4h4v16zm6 0V12h4v8z",
  team:"M3 20v-2a5 5 0 0110 0v2M11.5 7a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0M15 4a3 3 0 010 6m1 3a5 5 0 015 5v2",
  location:"M12 22S4 14 4 9a8 8 0 1116 0c0 5-8 13-8 13z M15 9a3 3 0 11-6 0 3 3 0 016 0",
  chat: "M4 4h16v12H9l-5 4z M8 9h8m-8 3h5",
  calendar: "M3 6h18v15H3z M3 10h18M8 3v5m8-5v5 M8 14h1m4 0h1m-6 3h1",
  swap: "M3 8h17l-4-4m5 12H4l4 4",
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
      {signedIn && <nav aria-label="MyLearna account" className={s.account}>
        {!shared && <a href="/login?workspaces=1"><DeskIcon name="swap"/>Switch workspace</a>}
        <a href="/sign-out">Sign out</a>
      </nav>}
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
