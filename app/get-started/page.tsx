"use client";

import React from "react";
import Link from "next/link";
import PublicSiteShell, { publicButtonStyle, publicCardStyle } from "@/app/components/PublicSiteShell";
import { familyRegistrationOpen } from "@/lib/familyRegistration";

const steps = [
  ["Set up one learner", "In My Profile, confirm your state or territory and add a learner. In My Settings, check your curriculum and privacy choices. You can add other learners later.", "/demo?source=get-started-family", "Meet the demo family"],
  ["Plan a day", "In My Calendar, choose Set up learning year. Check the dates and time zone, then add a learning period. Use Add to this date for one activity. Find it in My Day. A weekly timetable can wait.", "/learning-preview?studio=week", "Try a sample week"],
  ["Save a learning moment", "Choose Quick Capture and check the learner. Try a note like “River folded a strip into quarters and showed that two quarters make a half.” Select Save learning on a phone or Save learning moment on desktop. A photo is optional.", "/demo?source=get-started-note&view=capture", "Try a fictional capture"],
  ["Find it again", "Open My Portfolio for that learner. Check the date and read the note. If you cannot see it, check the selected learner and filters before saving it again.", "/demo?source=get-started-portfolio&view=portfolio", "See the demo portfolio"],
  ["Prepare a family report", "Open My Reports and choose the learner. Check the start and end dates. Choose “Use full learning year” for the saved year or “Use suggested period” for a range that may be shorter. Select the entries, choose Preview final PDF, then Download reviewed PDF. My Outputs lists the export history. Keep the downloaded file somewhere private.", "/demo?source=get-started-report&view=report", "See a sample report"],
] as const;

const questions = [
  ["Can we start without a timetable?", "Yes. Once you have a family profile and learner, try one text note. You can set up dates and a usual week later."],
  ["What if our week changes?", "My Day shows the plan for a date. On Deck holds ideas you want to return to. In Recover my week, choose Keep in focus for unfinished learning you still want to do. Your calendar stays as it was."],
  ["How do I find a missing note?", "In My Portfolio, check the learner and date filters. In My Reports, also check the reporting period and which entries are selected. Check the saved record before entering it again."],
  ["What if several children learn together?", "In Quick Capture, check every learner who took part before saving. If their learning differed, write separate notes to describe what each child did."],
  ["Why is a photo unavailable?", "Check that the observation date falls within a saved learning year, then check media storage in My Settings. You can still save a text note. Avoid deleting evidence to free up space."],
  ["What if the email code does not arrive?", "Check the email address and junk folder. Use the newest code on the original sign-in screen. Never send a code to support."],
  ["Does a family report complete registration with an authority?", "No. MyLearna helps you organise your own records. Check your state or territory’s requirements separately."],
];

export default function GetStartedPage() {
  return <PublicSiteShell eyebrow="Australian Homeschool" heroTitle="Your first week with MyLearna"
    heroText="Start with one learner and one observation. The examples use fictional families. Please use made-up details in the demo."
    primaryCta={{label:"Try Quick Capture", href:"/demo?source=get-started-primary&view=capture"}}
    secondaryCta={{label:"Sign in",href:"/login"}} compactHero>
    {!familyRegistrationOpen() && <p style={{lineHeight:1.6}}>New family registrations are paused. Existing families can sign in. You can explore the examples without an account.</p>}
    <section aria-labelledby="steps-title" style={{lineHeight:1.6,color:"#17204b"}}>
      <h2 id="steps-title">From a short note to a report</h2>
      <ol style={{display:"grid",gap:16,padding:0,listStyle:"none"}}>
        {steps.map(([title,body,href,action],i)=><li key={href} style={{...publicCardStyle(),minWidth:0}}>
          <h3 style={{margin:0}}>{i+1}. {title}</h3><p>{body}</p>
          <Link href={href} style={publicButtonStyle(false)}>{action}</Link>
        </li>)}
      </ol>
    </section>
    <section id="help" aria-labelledby="help-title" style={{...publicCardStyle(),scrollMarginTop:150,lineHeight:1.6,color:"#17204b"}}>
      <h2 id="help-title">Common questions</h2>
      {questions.map(([title,answer])=><details key={title}>
        <summary style={{cursor:"pointer",padding:"12px 0",fontWeight:700}}>{title}</summary><p>{answer}</p>
      </details>)}
      <p><Link style={{textDecoration:"underline",color:"#1d4ed8"}} href="/contact">Contact MyLearna</Link> for account help. Leave out names, records, passwords and codes.</p>
    </section>
  </PublicSiteShell>;
}
