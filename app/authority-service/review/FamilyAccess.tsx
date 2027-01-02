"use client";
import {useEffect,useState} from "react";
import {reviewBackend} from "@/lib/authority-enrolment/review-backend";
import {prepareQueue,type Case} from "./queue";
import s from "./family.module.css";

const review="/authority-service/review?authority=family#";
const sections=[["requests","Requests and messages"],["submitted","Submitted evidence"],
  ["outcomes","Review outcomes"],["deadlines","Reporting deadlines"]] as const;

export function useFamilyReviews(userId?:string){
  return useFamilyReviewStatus(userId)?.rows ?? [];
}

export function useFamilyReviewStatus(userId?:string){
  const [result,set]=useState<{owner:string;rows:Case[] | null}>();
  useEffect(()=>{
    if(!userId||!reviewBackend)return;
    let active=true,sequence=0;
    async function refresh(){
      const token=++sequence;
      try{
        const {supabase}=await import("@/lib/supabaseClient");
        if(!active)return;
        const {data,error}=await supabase.rpc("authority_review_queue");
        if(error||!Array.isArray(data))throw Error();
        if(active&&token===sequence)set({owner:userId!,rows:data.filter((r:Case)=>r.role==="guardian"&&r.state!=="invite")});
      }catch{if(active&&token===sequence)set({owner:userId!,rows:null})}
    }
    function check(){if(!document.hidden)void refresh()}
    check();
    const timer=setInterval(check,30000);
    window.addEventListener("focus",check);
    document.addEventListener("visibilitychange",check);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener("focus",check);document.removeEventListener("visibilitychange",check)};
  },[userId]);
  return result&&result.owner===userId?result:undefined;
}

export function AuthorityLinks({rows}:{rows:Case[]}){
  if(!rows.length)return null;
  const n=rows.filter(r=>r.state==="asked"||r.state==="waiting").length;
  return <section className={s.links} aria-label="My Authority">
    <strong>My Authority</strong>
    {sections.map(([tab,title])=><a key={tab} href={review+tab}>{title}
      {tab==="requests"&&n>0&&<b aria-label={n+" requiring action"}>{n}</b>}</a>)}
  </section>;
}

export function AuthorityNotice({rows}:{rows:Case[]}){
  const pending=prepareQueue(rows,new Date()).filter(x=>x.action);
  const item=pending[0];
  if(!item)return null;
  const {row,deadline,late}=item;
  return <section className={s.notice} aria-label="Authority action required">
    <div><strong>{row.state==="asked"?"Your review officer has a question":"Your authority has requested evidence"}</strong>
      <p>{row.learner} · {row.focus} · {row.authority}</p>
      {deadline&&<span>{late?"Overdue":"Due"} · {new Date(deadline+"T12:00:00").toLocaleDateString("en-AU",{dateStyle:"medium"})}</span>}
      {pending.length>1&&<a href={review+"requests"}>View all {pending.length} requests requiring action</a>}
    </div>
    <a className={s.action} href={review+"case="+row.id}>{item.action} →</a>
  </section>;
}
