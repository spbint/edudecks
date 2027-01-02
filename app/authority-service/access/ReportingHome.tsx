"use client";

import { useEffect, useState } from "react";
import { DeskIcon } from "../GovernanceFrame";
import { useFamilyReviewStatus } from "../review/FamilyAccess";
import type { ReviewAction } from "../workspace";
import { dayKey, prepareQueue, familyStates as labels, type Case } from "../review/queue";
import s from "./reporting-home.module.css";

type Enrolment = { id: string; authority_name: string; learner_label: string };
const resources = [
  [
    "requests",
    "reviews",
    "Evidence requests",
    "View requests and submitted work",
  ],
  [
    "registrations",
    "calendar",
    "Registrations",
    "Check your registration progress",
  ],
  ["messages", "chat", "Messages", "Read correspondence and reply"],
] as const;
type Snapshot = { enrolments: Enrolment[]; rows: Case[] };

// The signed-in desk rechecks the guardian's links on every refresh. Keep
// navigation available even if the summary is still loading or unavailable.
export function FamilyDashboard({ action }: { action: ReviewAction }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>();
  const [revision, retry] = useState(0);
  useEffect(() => {
    let version = 0;
    async function load() {
      const current = ++version;
      if (document.hidden) { setSnapshot(undefined); return; }
      try {
        const { data, error } = await action("family_home", {});
        if (current !== version) return;
        const result = data as Snapshot;
        if (error || !Array.isArray(result?.enrolments) || !Array.isArray(result?.rows) ||
            !result.enrolments.length || !result.enrolments.every(e => e && typeof e.learner_label === "string" &&
              typeof e.authority_name === "string" && typeof e.id === "string")) throw Error();
        setSnapshot(result);
      } catch { if (current === version) setSnapshot(null); }
    }
    void load();
    const timer = window.setInterval(load, 30000);
    document.addEventListener("visibilitychange", load);
    return () => {
      version++;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [action, revision]);
  return <ReportingCards embedded enrolments={snapshot?.enrolments ?? []}
    result={snapshot ?? undefined} failed={snapshot === null}
    retry={() => { setSnapshot(undefined); retry(v => v+1); }} />;
}

// Review data may arrive before a membership refresh. Only show the intersection
// with the active guardian enrolments returned for the current signed-in user.
export default function ReportingHome({
  userId,
  enrolments,
}: {
  userId: string;
  enrolments: Enrolment[];
}) {
  const result = useFamilyReviewStatus(userId);
  return <ReportingCards enrolments={enrolments} result={result} />;
}

function ReportingCards({ enrolments, result, embedded = false, failed, retry }: {
  enrolments: Enrolment[];
  result?: { rows: Case[] | null };
  embedded?: boolean;
  failed?: boolean;
  retry?: () => void;
}) {
  const review = embedded ? "" : "/authority-service/review?authority=family";
  const Heading = embedded ? "h1" : "h2";
  const Subheading = embedded ? "h2" : "h3";
  const [filter, setFilter] = useState<"all" | "action">("all");
  const byId = new Map(enrolments.map((e) => [e.id, e]));
  const now = new Date();
  const cases = prepareQueue(
    (result?.rows ?? []).filter(
      (row) =>
        byId.has(row.id) &&
        row.role === "guardian" &&
        Object.hasOwn(labels, row.state),
    ),
    now,
  );
  const summaries = new Map(cases.map((item) => [item.row.id, item]));
  const pending = cases.filter((item) => item.action);
  const complete = !!result && byId.size > 0 && summaries.size === byId.size;
  const ordered = [
    ...summaries.keys(),
    ...enrolments.filter((e) => !summaries.has(e.id)).map((e) => e.id),
  ];
  const visible =
    filter === "all" || !complete
      ? ordered
      : pending.map((item) => item.row.id);
  return (
    <section className={s.home} aria-labelledby="reporting-title">
      <div className={s.title}>
        <Heading id="reporting-title">Reports and requests</Heading>
        <p>Respond to your authority and follow each learner’s progress.</p>
      </div>
      <nav className={s.resources} aria-label="Family reporting">
        {resources.map(([key, icon, title, caption]) => (
          <a key={key} href={review + "#" + key}>
            <span className={s.icon}>
              <DeskIcon name={icon} />
            </span>
            <span>
              <strong>{title}</strong>
              <small>{caption}</small>
            </span>
            <DeskIcon name="arrow" />
          </a>
        ))}
      </nav>
      <div className={s.heading}>
        <Subheading>Your learners</Subheading>
        {complete && (
          <div role="group" aria-label="Filter learners">
            <button
              type="button"
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              All ({enrolments.length})
            </button>
            <button
              type="button"
              aria-pressed={filter === "action"}
              onClick={() => setFilter("action")}
            >
              Needs a response ({pending.length})
            </button>
          </div>
        )}
      </div>
      {failed && <p role="alert">We couldn’t check your learners. <button type="button" onClick={retry}>Try again</button></p>}
      {!failed && !complete && (
        <p role="status">
          {!result
            ? "Checking your requests…"
            : "Some statuses are unavailable. Open Evidence requests to check for updates."}
        </p>
      )}
      {complete && !visible.length && (
        <p role="status">No evidence requests need a response right now.</p>
      )}
      <ul className={s.learners}>
        {visible.map((id) => {
          const e = byId.get(id)!;
          const item = summaries.get(id);
          const initials = e.learner_label
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => word[0])
            .join("")
            .toUpperCase();
          const due = item?.deadline;
          const date = due && new Date(due + "T12:00:00");
          const href = item
            ? review + "#case=" + encodeURIComponent(id)
            : review + "#requests";
          return (
            <li key={id}>
              <a className={s.learner} href={href}>
                <span className={s.person}>
                  <span className={s.avatar} aria-hidden="true">
                    {initials}
                  </span>
                  <span>
                    <strong>{e.learner_label}</strong>
                    <small>Account holder · {e.authority_name}</small>
                  </span>
                </span>
                <span className={s.detail}>
                  <span className={s.state} data-urgent={!!item?.action}>
                    {item
                      ? labels[item.row.state]
                      : result
                        ? "Check status"
                        : "Checking…"}
                  </span>
                  {item?.row.focus && <strong>{item.row.focus}</strong>}
                  {date && Number.isFinite(date.getTime()) && (
                    <time
                      dateTime={due}
                      className={item?.late ? s.late : undefined}
                    >
                      {item?.late
                        ? "Overdue"
                        : due === dayKey(now)
                          ? "Due today"
                          : "Due"}{" "}
                      ·{" "}
                      {date.toLocaleDateString("en-AU", {
                        dateStyle: "medium",
                      })}
                    </time>
                  )}
                </span>
                <span className={s.action}>
                  {item?.action || (item ? "View details" : "Open requests")}{" "}
                  <DeskIcon name="arrow" />
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      <p className={s.note}>
        <DeskIcon name="shield" />
        You’re an authorised respondent. Your private planner and journal stay
        with your family.
      </p>
    </section>
  );
}
