"use client";
import { useEffect } from "react";
import { DeskIcon } from "./GovernanceFrame";
import type { Authority } from "./workspace";
import s from "./workspace.module.css";

export default function WorkspacePicker({ authorities, selected, role, family = false, register = false, userId }: {
  authorities: Authority[]; selected?: string; role?: string; family?: boolean; register?: boolean; userId: string;
}) {
  useEffect(() => {
    if (selected) document.cookie = "governance-office-" + userId + "=" + encodeURIComponent(selected) +
      "; Path=/authority-service; SameSite=Lax; Secure";
  }, [selected, userId]);

  const path = "/authority-service/" + (register ? "office" : "review");
  const active = authorities.find(a => a.id === selected);
  const choices = <div className={s.links}>
    {authorities.map(a => <a key={a.id} href={path + "?authority=" + encodeURIComponent(a.id)}
      aria-current={a.id === selected ? "page" : undefined}>
      <span className={s.icon}><DeskIcon name="office" /></span>
      <span>{a.name}<small>{a.is_registrar ? "Registrar" : "Staff"}</small></span>
      <DeskIcon name="arrow" />
    </a>)}
    {family && <a href="/authority-service/review?authority=family" aria-current={!selected && role ? "page" : undefined}>
      <span className={s.icon}><DeskIcon name="files" /></span>
      <span>My family requests<small>Authorised guardian</small></span>
      <DeskIcon name="arrow" />
    </a>}
  </div>;
  if (!active && !role) return <nav className={s.options} aria-label="Governance workspace">{choices}</nav>;
  return <nav className={s.picker} data-family={!active} aria-label={active ? "Governance workspace" : "Family reporting workspace"}>
    <div className={s.context}>
      <span className={s.icon}><DeskIcon name={active ? "office" : "files"} /></span>
      <strong>{active?.name ?? "Family reporting"}</strong>
      {role && <span className={s.role}>{role}</span>}
    </div>
    {(authorities.length > 1 || family) && <details>
      <summary>{family ? "Change reporting role or authority" : "Switch authority"}</summary>
      {choices}
    </details>}
  </nav>;
}
