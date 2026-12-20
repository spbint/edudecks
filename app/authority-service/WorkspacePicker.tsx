"use client";
import {useEffect} from "react";
import type {Authority} from "./workspace";
import styles from "./workspace.module.css";

export default function WorkspacePicker({authorities,selected,role,family=false,register=false,userId}:{
  authorities:Authority[]; selected?:string; role?:string; family?:boolean; register?:boolean; userId:string;
}) {
  useEffect(()=>{
    if (selected) document.cookie="governance-office-"+userId+"="+encodeURIComponent(selected)+
      "; Path=/authority-service; SameSite=Lax; Secure";
  },[selected,userId]);
  const path="/authority-service/"+(register?"office":"review");
  return <nav className={styles.picker} aria-label="Governance workspace">
    <div><strong>{selected?authorities.find(a=>a.id===selected)?.name:role?"Family reporting":"Choose an authority"}</strong>
      {role&&<small>{role}</small>}</div>
    {(authorities.length>1||family)&&<div className={styles.links}>
      {authorities.map(a=><a key={a.id} href={path+"?authority="+encodeURIComponent(a.id)}
        aria-current={a.id===selected?"page":undefined}>{a.name}</a>)}
      {family&&<a href="/authority-service/review?authority=family" aria-current={!selected&&role?"page":undefined}>My family requests</a>}
    </div>}
  </nav>;
}
