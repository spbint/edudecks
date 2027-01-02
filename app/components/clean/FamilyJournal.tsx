"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { listFamilyJournalMoments } from "@/lib/clean/evidence/client";
import { readCaptureReflection } from "@/lib/clean/evidence/captureReflection";
import { buildEvidenceLearnerLabel, getEvidencePreviewImage } from "@/lib/clean/portfolio/evidencePresentation";
import { buildLearnerContextHref } from "@/lib/clean/learners/learnerContextHref";
import { addJournalFollowup, listJournalFollowups, type JournalFollowup } from "@/lib/clean/portfolio/journalFollowups";
import EvidenceThumbnail from "./evidence/EvidenceThumbnail";
import styles from "./FamilyJournal.module.css";

type Props = {
  familyId: string;
  learnerId: string;
  learners: Map<string, string>;
  momentId?: string;
  revisitId?: string;
  showFollowups?: boolean;
};
type Moments = Awaited<ReturnType<typeof listFamilyJournalMoments>>;

function dateLabel(date: string) {
  return new Intl.DateTimeFormat("en-AU", { dateStyle: "long" }).format(new Date(date + "T12:00:00"));
}

export function journalMomentHref(portfolioPath: string, learnerId: string, momentId: string, followups = false) {
  return buildLearnerContextHref(portfolioPath, learnerId, { moment: momentId, section: followups ? "followups" : null });
}

export default function FamilyJournal(props: Props) {
  return <JournalSelection key={JSON.stringify([props.familyId, props.learnerId, props.momentId, props.revisitId])} {...props} />;
}

function JournalSelection({ familyId, learnerId, learners, momentId, revisitId, showFollowups }: Props) {
  const pathname = usePathname();
  const [moments, setMoments] = useState<Moments | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const clean = pathname.startsWith("/clean-");
  const portfolio = clean ? "/clean-my-portfolio" : "/my-portfolio";
  const day = buildLearnerContextHref(clean ? "/clean-my-day" : "/my-day", learnerId, { journal_moment: momentId });
  useEffect(() => {
    let current = true;
    listFamilyJournalMoments(familyId, learnerId, momentId).then(rows => {
      if (current) {
        setMoments(rows);
        setIndex(revisitId ? Math.max(0, rows.findIndex(row => row.evidence.id === revisitId)) : 0);
      }
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [familyId, learnerId, momentId, revisitId, attempt]);

  const back = momentId && <nav className={styles.links}><Link href={day}>Back to My Day</Link><Link href={buildLearnerContextHref(portfolio, learnerId)}>My Portfolio</Link></nav>;
  if (!momentId && (failed || !moments?.length)) {
    return <section className={styles.journal} data-day="true" aria-label="From your family journal">
      <header className={styles.heading}><h2>From your family journal</h2></header>
      <div className={styles.card}>
        {failed ? <div className={styles.copy}>
          <p role="alert">Your journal couldn’t be loaded.</p>
          <button onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button>
        </div> : !moments ? <p className={styles.hint} role="status">Loading your journal…</p> :
          <div className={styles.copy}><p className={styles.hint}>Your first moment will appear here.</p>
            <div className={styles.links}><Link href={buildLearnerContextHref(portfolio, learnerId)}>My Portfolio</Link></div>
          </div>}
      </div>
    </section>;
  }
  if (failed) return <section className={styles.card}>{back}<p>Your journal couldn’t be loaded.</p><button onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button></section>;
  if (!moments) return <p role="status">Opening your moment…</p>;
  const moment = moments[index];
  if (!moment) return <section className={styles.card}>{back}<p>This moment is unavailable in this Portfolio.</p></section>;

  const { evidence, followupCount } = moment;
  const title = evidence.title || evidence.whatHappened.split("\n")[0];
  const image = getEvidencePreviewImage(evidence);
  const { parentNote, learnerReflection } = readCaptureReflection(evidence.reflection);
  const link = journalMomentHref(portfolio, learnerId, evidence.id);
  const Heading = momentId ? "h1" : "h3";
  const label = buildEvidenceLearnerLabel(evidence, learners);
  return <section className={styles.journal} data-day={!momentId} aria-label={momentId ? "Portfolio moment" : "From your family journal"}>
    {back}
    {!momentId && <header className={styles.heading}><h2>From your family journal</h2>
      {moments.length > 1 && <button onClick={() => setIndex(n => (n + 1) % moments.length)}>Show another moment</button>}
    </header>}
    <article className={styles.card} aria-live={momentId ? undefined : "polite"}>
      <div className={image ? styles.withPhoto : styles.copy}>
        <div className={styles.copy}>
          <p className={styles.meta}>{label} · <time dateTime={evidence.observedOn}>{dateLabel(evidence.observedOn)}</time></p>
          <Heading>{title}</Heading>
          {learnerReflection && <blockquote>“{learnerReflection}”<cite>Learner’s words</cite></blockquote>}
          {evidence.whatHappened && evidence.whatHappened !== title && <p>{evidence.whatHappened}</p>}
          {parentNote && parentNote !== evidence.whatHappened && parentNote !== title && <p>{parentNote}</p>}
          {!momentId && <div className={styles.links}><Link href={link}>Open this moment in Portfolio</Link>
            {followupCount > 0 && <Link href={journalMomentHref(portfolio, learnerId, evidence.id, true)}>{followupCount} follow-up{followupCount === 1 ? "" : "s"}</Link>}
          </div>}
        </div>
        {image && <div className={styles.media}><EvidenceThumbnail image={image} mediaClassName={styles.thumbnail} /></div>}
      </div>
    </article>
    {momentId && <Followups evidenceId={evidence.id} focus={Boolean(showFollowups)} />}
  </section>;
}

function Followups({ evidenceId, focus }: { evidenceId: string; focus: boolean }) {
  const [rows, setRows] = useState<JournalFollowup[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });
  const [voice, setVoice] = useState<JournalFollowup["voice"]>("parent");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(0);
  const requestId = useRef("");
  const inFlight = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focus) heading.current?.focus(); }, [focus]);
  useEffect(() => {
    let current = true;
    listJournalFollowups(evidenceId, page * 50).then(result => {
      if (!current) return;
      setRows(previous => page === 0 ? result : [...previous.slice(0, page * 50), ...result]);
      setMore(result.length === 50);
    }).catch(() => { if (current) setLoadError(true); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [evidenceId, page, revision]);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (inFlight.current || !date || !note.trim()) return;
    inFlight.current = true;
    setSaving(true);
    setMessage("");
    requestId.current ||= crypto.randomUUID();
    try {
      await addJournalFollowup(evidenceId, { id: requestId.current, observed_on: date, voice, note: note.trim() });
      setPage(0);
      setRevision(v => v + 1);
      setOpen(false);
      setNote("");
      requestId.current = "";
      setMessage("Follow-up saved.");
    } catch { setMessage("The save could not be confirmed. Your note is still here. Try again."); }
    finally { inFlight.current = false; setSaving(false); }
  }
  return <section className={styles.card}>
    <h2 ref={heading} tabIndex={-1}>Follow-ups</h2>
    {rows.map(row => <div className={styles.note} key={row.id}><p className={styles.meta}>{dateLabel(row.observed_on)} · {row.voice === "parent" ? "Parent observation" : "Learner’s words"}</p><p>{row.note}</p></div>)}
    {loadError ? <p role="alert">Couldn’t load follow-ups. <button onClick={() => { setLoadError(false); setLoading(true); setRevision(v => v + 1); }}>Try again</button></p> :
      more && <button disabled={loading} onClick={() => { setLoading(true); setPage(p => p + 1); }}>Show older follow-ups</button>}
    {message && <p role="status">{message}</p>}
    {open ? <form onSubmit={save} className={styles.form}>
      <label>Date of the follow-up<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label>Whose words are these?<select value={voice} onChange={e => setVoice(e.target.value as JournalFollowup["voice"])}>
        <option value="parent">Parent observation</option><option value="learner">Learner’s words</option></select></label>
      <label>What did you notice this time?<textarea autoFocus required maxLength={3000} rows={3} value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className={styles.links}><button disabled={saving || !note.trim()} type="submit">Save follow-up</button><button type="button" disabled={saving} onClick={() => { setOpen(false); setMessage(""); }}>Cancel</button></div>
    </form> : <button onClick={() => { setMessage(""); setOpen(true); }}>Add a follow-up</button>}
  </section>;
}
