"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { placeValueAlt, placeValuePhoto } from "@/app/lib/publicBrand";
import s from "./products.module.css";

export type Step = {
  label: string;
  title: string;
  description: string;
  status: string;
  heading: string;
  text: string;
  photo?: boolean;
};

export default function Walkthrough({
  caption,
  record,
  steps,
}: {
  caption: string;
  record: string;
  steps: readonly [Step, ...Step[]];
}) {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const next = steps[index + 1];
  return (
    <div className={s.walk} id="how-it-works">
      <div className={s.steps} role="group" aria-label="Walkthrough steps">
        {steps.map(({ label }, i) => (
          <button type="button" key={label} aria-pressed={index === i} onClick={() => setIndex(i)}>
            {label}
          </button>
        ))}
      </div>
      <div className={s.stage} aria-live="polite" aria-atomic="true">
        <div className={s.story}>
          <div className={s.over}>
            {caption} · {index + 1} of {steps.length}
          </div>
          <h2>{step.title}</h2>
          <p>{step.description}</p>
          <div className={s.horiz}>
            <button type="button" className={s.btn} onClick={() => setIndex(next ? index + 1 : 0)}>
              {next ? "Next · " + next.label : "Start again"}
            </button>
            <Link href="/">Exit preview</Link>
          </div>
        </div>
        <div className={s.illustration}>
          <div className={s.record}>
            {step.photo && (
              <Image
                src={placeValuePhoto}
                alt={placeValueAlt}
                width={1536}
                height={1024}
                sizes="(max-width: 490px) 88vw, 410px"
              />
            )}
            <div className={s.detail}>
              <div className={s.bar}>
                <strong className={s.small}>{record}</strong>
                <span className={s.status}>{step.status}</span>
              </div>
              <h3>{step.heading}</h3>
              <p>{step.text}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
