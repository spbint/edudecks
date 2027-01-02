"use client";

import type {Framework} from "../framework";
import React, { type FormEvent, useEffect, useRef, useState } from "react";
import { useAuthorityFormReady } from "@/lib/authority-enrolment/form-ready";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { closeEnrolment, openEnrolment, reissueInvitation } from "./actions";
import styles from "./office.module.css";

export type Enrolment = {
  id: string;
  authority_id: string;
  can_review?: boolean;
  learner_label: string;
  guardian_email: string;
  status: "invited" | "active" | "closed";
  created_at: string;
  expires_at: string | null;
};

type Confirmation = { row: Enrolment; operation: "reissue" | "close" };
type IssuedLink = { mail?: string; recipient: string; learner: string; href: string; expiresAt: string };
const statusNames = { invited: "Invited", active: "Active", closed: "Closed" };
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
function date(value: string) { return dateFormat.format(new Date(value)) + " UTC"; }

export default function OfficeRegister({ officerUserId, authority, enrolments,framework,unavailable }: {
  framework?:Framework;unavailable?:boolean;
  officerUserId: string; authority: { id: string; name: string }; enrolments: Enrolment[];
}) {
  const router = useRouter();
  const ready = useAuthorityFormReady();
  const learnerInput = useRef<HTMLInputElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const emailDelivery = useRef<HTMLInputElement>(null);
  const resend = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const createKey = useRef<{ identity: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<IssuedLink | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [message, setMessage] = useState("");
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (message) feedback.current?.focus();
  }, [message]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());

  const [filter, setFilter] = useState<"all" | "active" | "invited">("all");
  const [query, setQuery] = useState("");
  const statusOf = (row: Enrolment) => dismissedIds.has(row.id) ? "closed" : row.status;
  const shown = enrolments.filter(row => (filter === "all" || statusOf(row) === filter) &&
    row.learner_label.toLowerCase().includes(query.trim().toLowerCase()));

  const [actorChanged, setActorChanged] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user.id !== officerUserId) {
        setActorChanged(true);
        window.location.replace("/authority-service/office");
      }
    });
    const handleRestore = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pageshow", handleRestore);
    return () => { data.subscription.unsubscribe(); window.removeEventListener("pageshow", handleRestore); };
  }, [officerUserId]);

  async function perform(
    work: () => ReturnType<typeof openEnrolment>,
    learner: string, recipient: string, success: () => void,
  ) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setIssued(null);
    setCopied(false);
    setError(false);
    setMessage("");
    try {
      const result = await work();
      if (!result.ok) {
        setMessage(result.message);
        setError(true);
        return;
      }
      if (result.invitation) {
        const href = new URL("/authority-service/access", window.location.origin);
        href.hash = "invite=" + encodeURIComponent(result.invitation.invitation_token);
        setIssued({ mail: result.invitation.mail, learner, recipient, href: href.toString(), expiresAt: result.invitation.expires_at });
        setMessage("Activation link ready.");
      } else {
        setMessage("Enrolment closed. Access for this enrolment has ended.");
      }
      success();
    } catch {
      setError(true);
      setMessage("The change could not be confirmed. Check the register before retrying.");
    } finally {
      // Fetch again even on failure: the transaction may have succeeded before the connection dropped.
      router.refresh();
      locked.current = false;
      setBusy(false);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!ready||unavailable) return;
    if(framework?.policy&&!new FormData(form).has("checked"))return;
    const learner = learnerInput.current?.value.trim();
    const email = emailInput.current?.value.trim().toLowerCase();
    if (!learner || !email) return;
    const identity = JSON.stringify([authority.id, learner, email]);
    if (createKey.current?.identity !== identity) createKey.current = { identity, id: crypto.randomUUID() };
    const requestId = createKey.current.id;
    await perform(() => openEnrolment(authority.id, learner, email, requestId, emailDelivery.current?.checked === true,framework?.policy?framework.revision:undefined), learner, email, () => {
      createKey.current = null;
      form.reset();
      setQuery(""); setFilter("all"); setConfirmation(null);
    });
  }

  async function confirmAction() {
    if (!confirmation) return;
    const { row, operation } = confirmation;
    await perform(() => operation === "close" ? closeEnrolment(row.id,authority.id) : reissueInvitation(row.id, resend.current?.checked === true,authority.id),
      row.learner_label, row.guardian_email, () => {
        if (operation === "close") setDismissedIds((ids) => new Set(ids).add(row.id));
        setConfirmation(null);
      });
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      document.querySelector<HTMLInputElement>("#activation-link")?.select();
      setMessage("Copy the selected link using your device’s copy command.");
    }
  }

  if (actorChanged) return <p role="status">Opening the current sign-in…</p>;
  return (
    <>
      <div role="group" aria-label="Enrolment filters" className={styles.filters}>
        {(["all", "active", "invited"] as const).map(state => <button type="button" key={state}
          aria-pressed={filter === state} disabled={busy} onClick={() => {
            setFilter(state);
            setConfirmation(null);
            if (state === "all") setQuery("");
          }}>
          <span>{state === "all" ? "All records" : statusNames[state]}</span>{" "}
          <b>{state === "all" ? enrolments.length : enrolments.filter(row => statusOf(row) === state).length}</b>
        </button>)}
      </div>
      <p ref={feedback} tabIndex={-1} className={error ? styles.error : styles.notice} role="status">{message}</p>
      {issued && (
        <section className={styles.card} aria-labelledby="link-heading">
          <h2 id="link-heading">Deliver the activation link</h2>
          <p role="status">{issued.mail === "accepted" ? "Email accepted by the mail provider. Inbox delivery is unconfirmed." :
            issued.mail === "unconfirmed" ? "Email delivery could not be confirmed. Check with the guardian before replacing this link." :
            "No email was sent. Share the link through your approved channel."}</p>
          <p>This single-use link is for <strong>{issued.recipient}</strong> regarding <strong>{issued.learner}</strong>. It expires on {date(issued.expiresAt)}.</p>
          <div className={styles.copy}><input id="activation-link" aria-label="Single-use activation link" type="text" readOnly value={issued.href} onFocus={(event) => event.currentTarget.select()} />
            <button type="button" onClick={() => void copy(issued.href)}>{copied ? "Copied" : "Copy link"}</button>
            <button className={styles.secondary} type="button" onClick={() => setIssued(null)}>Hide link</button></div>
        </section>
      )}
      <section className={styles.card} aria-labelledby="records-heading">
        <div className={styles.toolbar}>
          <h2 id="records-heading">Learner enrolments</h2>
          {!unavailable && <a href="#new-enrolment">Add learner</a>}
        </div>
        {!!enrolments.length && <label className={styles.search}>Find a learner
          <input type="search" placeholder="Name or reference" value={query} disabled={busy}
            onChange={event => { setQuery(event.target.value); setConfirmation(null); }} />
        </label>}
        {!enrolments.length ? <p>No enrolments yet. Use the form below to add a learner.</p> :
          !shown.length ? <p role="status">No enrolments match your filters.</p> : <ul className={styles.records}>
          {shown.map((row) => {
            const status = statusOf(row);
            return <li key={row.id}>
              <div className={styles.summary}><div><strong>{row.learner_label}</strong><span>{row.guardian_email}</span></div>
                <span className={styles.pill} data-state={status}>{statusNames[status]}</span></div>
              {status === "invited" && row.expires_at && <p className={styles.date}>Invitation expiry: {date(row.expires_at)}</p>}
              {status !== "closed" && <div className={styles.actions}>
                {status === "active" && row.can_review === true && !busy &&
                  <a className={styles.review} href={"/authority-service/review?authority=" + encodeURIComponent(authority.id) + "#case=" + encodeURIComponent(row.id)}
                    aria-label={"Open review for " + row.learner_label}>Open review →</a>}
                {status === "invited" && <button className={styles.secondary} type="button" disabled={busy || !ready} onClick={() => setConfirmation({ row, operation: "reissue" })}>Replace link</button>}
                <button className={styles.quiet} type="button" disabled={busy || !ready} onClick={() => setConfirmation({ row, operation: "close" })}>Close enrolment</button>
              </div>}
              {confirmation?.row.id === row.id && status !== "closed" && <div className={styles.confirm}>
                <strong>{confirmation.operation === "close" ? "Close this enrolment?" : "Replace this invitation?"}</strong>
                <p>{confirmation.operation === "close" ? "This ends access for this learner’s authority enrolment and cancels any unused invitation." : "The previous invitation stops working. Deliver the new link to this guardian."}</p>
                {confirmation.operation === "reissue" && <label key={row.id}><input type="checkbox" ref={resend} disabled={busy || !ready}/> Email the replacement to {row.guardian_email}</label>}
                <div className={styles.actions}><button type="button" disabled={busy || !ready} onClick={() => void confirmAction()}>{confirmation.operation === "close" ? "Confirm closure" : "Create replacement"}</button>
                <button type="button" className={styles.secondary} disabled={busy || !ready} onClick={() => setConfirmation(null)}>Cancel</button></div>
              </div>}
            </li>;
          })}
        </ul>}
      </section>
      <section id="new-enrolment" tabIndex={-1} className={styles.card} aria-labelledby="new-heading">
        <h2 id="new-heading">Open an enrolment</h2>
        <p>Use the guardian email your authority has verified for this learner.</p>
        <form method="post" action="/authority-service/office" onSubmit={create} className={styles.form}>
          {unavailable&&<p role="alert">Registration settings unavailable. Reload before creating an enrolment.</p>}
          {framework?.policy&&<div className={styles.notice}>
            <strong>{framework.policy.name} · v{framework.revision}</strong>
            <p>{framework.policy.registration}</p>
            <label><input name="checked" type="checkbox" required/> I have checked these requirements for this learner.</label>
          </div>}
          <label>Learner name or reference<input ref={learnerInput} id="officer-learner" required maxLength={120} type="text" autoComplete="off" disabled={busy || !ready} /></label>
          <label>Guardian email<input ref={emailInput} id="officer-guardian-email" required maxLength={254} type="email" autoComplete="off" disabled={busy || !ready} /></label>
          <label style={{display:"flex",alignItems:"center"}}><input type="checkbox" ref={emailDelivery} disabled={busy || !ready}/>Email the activation link to this guardian</label>
          <button type="submit" disabled={busy || !ready || unavailable}>Create enrolment</button>
        </form>
        <noscript><p>Enable JavaScript to create an enrolment in this register.</p></noscript>
      </section>
    </>
  );
}
