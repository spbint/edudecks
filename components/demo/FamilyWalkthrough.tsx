"use client";

import { useEffect, useRef, useState } from "react";
import BrandHomeLink from "@/app/components/BrandHomeLink";
import { trackPublicAcquisitionEvent } from "@/app/lib/publicAnalytics";
import styles from "./FamilyWalkthrough.module.css";

const steps = ["Today", "Week", "Capture", "Portfolio", "Report"];
const titles = ["Meet Alex", "A week around the kitchen table", "Choose a learning note", "Alex’s portfolio", "Alex’s family report"];
const actions = ["See Alex’s week", "Try Quick Capture", "Add to sample portfolio", "Preview family report", "Start again"];
const notes = [
  "Alex showed 34 using three tens and four ones.",
  "Alex counted 10, 20, 30, then four more to make 34.",
];
const next = ["Try making 43 and compare the two numbers.", "Try counting on from 40 to make 46."];

export default function FamilyWalkthrough({ view }: { view?: string }) {
  const initial = Math.max(0, steps.findIndex(step => step.toLowerCase() === view));
  const [step, setStep] = useState(initial);
  const [choice, setChoice] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const move = useRef(false);
  useEffect(() => { trackPublicAcquisitionEvent("public_demo_started", "/demo"); }, []);
  useEffect(() => {
    if (move.current) {
      heading.current?.focus();
      window.scrollTo(0, 0);
      move.current = false;
    }
  }, [step]);
  function go(index: number) {
    if (index === step) return;
    move.current = true;
    setStep(index);
  }
  function reset() { setChoice(0); go(0); }
  return <main className={styles.demo}>
    <header><BrandHomeLink href="/" compact /><span>Australian family demo</span><a href="/homeschool" style={{textDecoration:"underline",paddingBlock:10}}>Exit demo</a></header>
    <p>Alex is fictional. Try the examples without an account. Refreshing clears your choices.</p>
    <nav aria-label="Demo steps">{steps.map((label, i) =>
      <button type="button" key={label} aria-current={step === i ? "step" : undefined} onClick={() => go(i)}>{label}</button>
    )}</nav>
    <section aria-labelledby="family-heading">
      <strong>Step {step + 1} of 5 · Year 2 maths</strong>
      <h1 id="family-heading" ref={heading} tabIndex={-1}>{titles[step]}</h1>
      {step === 0 && <>
        <p>Alex has just built the number 34 with blocks. What would you like to remember about today?</p>
        <div className={styles.blocks} role="img" aria-label="Three rods of ten blocks and four single blocks">
          {[10,10,10,4].map((n,i) => <div key={i}>{Array.from({length:n},(_,j) => <span key={j} />)}</div>)}
        </div>
        <p>Three tens and four ones make 34.</p>
        <button type="button" onClick={() => go(2)}>Skip planning and try a note</button>
      </>}
      {step === 1 && <>
        <p>One activity and a chance to revisit it are enough for this example.</p>
        <h2>Tuesday · 9 February 2027</h2><p>Make 34 with blocks. Ask Alex to explain what each group represents.</p>
        <h2>Friday · 12 February</h2><p>{next[choice]} Move this activity if the week changes.</p>
      </>}
      {step === 2 && <fieldset><legend>What did Alex do on Tuesday?</legend>
        {notes.map((note,i) => <label key={note}><input type="radio" name="note" checked={choice===i} onChange={() => setChoice(i)} />{note}</label>)}
        <p>One sentence is enough. A photo is optional.</p>
      </fieldset>}
      {step === 3 && <><h2>9 February 2027 · Making 34</h2><blockquote>{notes[choice]}</blockquote>
        <p>Keep this note for the report, or go back to choose a different observation.</p></>}
      {step === 4 && <><p>Sample period · 8–12 February 2027</p><h2>Maths · Place value</h2>
        <blockquote>{notes[choice]}</blockquote><h2>What we’ll try next</h2><p>{next[choice]}</p>
        <p>This is a sample family record. It doesn’t submit anything to an authority.</p></>}
      <div className={styles.actions}>
        {step > 0 && <button type="button" onClick={() => go(step-1)}>Back</button>}
        <button type="button" className={styles.primary} onClick={() => step === 4 ? reset() : go(step+1)}>{actions[step]}</button>
      </div>
    </section>
    <footer><a href="/get-started#help">Family help</a><a href="/contact">Contact MyLearna</a>
      <details><summary>More examples</summary><p>The extended demo uses another fictional family, US terminology and some preview-only tools. Leaving clears your choices.</p><a href="/demo?view=extended">Open extended demo</a></details>
    </footer>
  </main>;
}
