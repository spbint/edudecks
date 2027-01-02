"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { useAuthorityFormReady } from "@/lib/authority-enrolment/form-ready";
import { useRouter } from "next/navigation";
import MyLearnaIdentity from "@/app/components/MyLearnaIdentity";
import { hasSupabaseEnv, supabase } from "@/lib/supabaseClient";
import { liveBackend, reviewBackend } from "@/lib/authority-enrolment/review-backend";
import ReportingHome from "./ReportingHome";
import styles from "./access.module.css";

const invitationKey = "mylearna.authority.pending-invitation";
const validToken = /^[a-f0-9]{64}$/;

// A reload can restore the pending invitation in this tab. It is removed after
// acceptance or dismissal. It is never written to a query string or shared storage.
function readInvitation() {
  const parts = new URLSearchParams(window.location.hash.slice(1));
  if (parts.has("invite")) {
    const raw = parts.get("invite") || "";
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    const token = validToken.test(raw) ? raw : "";
    try {
      if (token) sessionStorage.setItem(invitationKey, token);
      else sessionStorage.removeItem(invitationKey);
    } catch { /* The in-memory invitation works with storage disabled. */ }
    return { token, invalid: !token };
  }
  try {
    const token = sessionStorage.getItem(invitationKey) || "";
    return { token: validToken.test(token) ? token : "", invalid: false };
  } catch {
    return { token: "", invalid: false };
  }
}

type Enrolment = { id: string; authority_name: string; learner_label: string };
type Workspace = { authorities: { id: string; name: string }[]; guardian_enrolments: Enrolment[]; staff_mfa_required: boolean };
type Invitation = { authority_name: string; learner_label: string; expires_at: string };

function SignIn({ invitationToken }: { invitationToken: string }) {
  const ready = useAuthorityFormReady();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const normalizedEmail = email.trim().toLowerCase();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      if (awaitingCode) {
        const { error: verificationError } = await supabase.auth.verifyOtp({
          email: normalizedEmail, token: code.trim(), type: "email",
        });
        if (verificationError) throw verificationError;
      } else {
        const response = await fetch("/api/authority-service/sign-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ email: normalizedEmail, ...(invitationToken ? { invitationToken } : {}) }),
        });
        if (!response.ok) throw new Error("Code request failed");
        setCode("");
        setAwaitingCode(true);
      }
    } catch {
      setError(awaitingCode
        ? "That code could not be verified. Check the latest email or request a fresh code."
        : "We couldn’t request a code right now. Wait a moment and try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <section className={styles.card}>
    <h2>{awaitingCode ? "Enter your email code" : "Sign in with your own email"}</h2>
    {!awaitingCode && <p>Your authority provides access to its enrolments. No personal Homeschool subscription is required.</p>}
    <p>{awaitingCode
      ? `If ${normalizedEmail} is eligible, you’ll receive a sign-in code there. Enter it in this tab.`
      : invitationToken
        ? "Use the email address your authority invited. An existing MyLearna sign-in works here too."
        : "Use the email address linked to your authority account. First-time users can start with the invitation from their authority."}</p>
    {awaitingCode && <p>We can’t confirm delivery here. If no email arrives, check your spam folder and wait at least one minute before requesting another code. If the problem continues, contact your authority administrator.</p>}
    <form method="post" action="/authority-service/access" className={styles.form} onSubmit={submit}>
      {awaitingCode ? <label>Email code<input key="code" id="authority-email-code" disabled={busy || !ready} autoComplete="one-time-code" inputMode="numeric"
        pattern="[0-9]{6,10}" minLength={6} maxLength={10} required value={code}
        onChange={event => setCode(event.target.value)} /></label> :
        <label>Email address<input key="email" type="email" id="authority-email" disabled={busy || !ready} autoComplete="email" maxLength={254}
          required value={email} onChange={event => setEmail(event.target.value)} /></label>}
      <button type="submit" className={styles.primary} disabled={busy || !ready}>{busy ? "Please wait…" : awaitingCode ? "Verify code" : "Send sign-in code"}</button>
      {awaitingCode && <button type="button" className={styles.linkButton} disabled={busy}
        onClick={() => { setAwaitingCode(false); setError(""); setCode(""); }}>Change email or request another code</button>}
    </form>
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </section>;
}

function SignedIn({ user, token, clearToken, openOffice }: {
  user: User; token: string; clearToken: (expectedToken: string) => void; openOffice: boolean;
}) {
  const [review, setReview] = useState<{ token: string; workspace: Workspace; preview: Invitation | null } | null>(null);
  const current = review?.token === token ? review : null;
  const workspace = current?.workspace;
  const preview = current?.preview;
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      // Hide previously loaded data while rechecking membership, including
      // when a parent returns to a tab after an authority has closed a case.
      setReview(null);
      setLoadError(false);
      if (openOffice && !token) {
        window.location.replace("/authority-service/office");
        return;
      }
      try {
        const [work, invited] = await Promise.all([
          supabase.rpc("authority_my_workspaces"),
          token ? supabase.rpc("authority_preview_invitation", { p_token: token }) : Promise.resolve(null),
        ]);
        if (!active) return;
        if (work.error || !work.data || invited?.error) throw new Error("Workspace unavailable");
        const data = work.data as Workspace;
        setReview({ token, workspace: data, preview: (invited?.data as Invitation | null) ?? null });
      } catch {
        if (active) setLoadError(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [user.id, user.email, revision, token, openOffice]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") setRevision(value => value + 1); };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  async function accept() {
    if (!token || !preview || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setActionError("");
    try {
      const { data, error } = await supabase.rpc("authority_claim_invitation", { p_token: token });
      if (error || typeof data !== "string") throw new Error("Claim failed");
      setNotice("Invitation accepted. Your authority enrolment is linked to this sign-in.");
      clearToken(token);
    } catch {
      setActionError("We couldn’t confirm this invitation. Check your enrolments below or contact the authority for a fresh invitation.");
      setRevision(value => value + 1);
    } finally { inFlight.current = false; setBusy(false); }
  }

  async function changeAccount() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setActionError("");
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setActionError("We couldn’t sign you out. Try again.");
    } finally { inFlight.current = false; setBusy(false); }
  }

  return <>
    <div className={styles.identity}>
      <span>Signed in as <strong>{user.email}</strong></span>
      <nav aria-label="MyLearna account">
        <a href="/login?workspaces=1">Switch workspace</a>
        <button type="button" className={styles.linkButton} disabled={busy} onClick={changeAccount}>Sign out</button>
      </nav>
    </div>
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {actionError && <p className={styles.error} role="alert">{actionError}</p>}
    {loadError ? <section className={styles.card}><h2>We couldn’t open your accounts</h2>
      <button type="button" className={styles.secondary} onClick={() => setRevision(value => value + 1)}>Try again</button></section>
      : !workspace ? <p role="status">Checking your access…</p> : <>
        {token && <section className={styles.card}>
          <h2>{preview ? "Review your invitation" : "This invitation is unavailable for this sign-in"}</h2>
          {preview ? <>
            <dl className={styles.details}>
              <div><dt>Authority account holder</dt><dd>{preview.authority_name}</dd></div>
              <div><dt>Learner</dt><dd>{preview.learner_label}</dd></div>
              <div><dt>Your role</dt><dd>Authorised respondent</dd></div>
            </dl>
            <p>Accept to link this official enrolment to your sign-in. Your personal portfolio stays private.</p>
            <button type="button" className={styles.primary} disabled={busy} onClick={accept}>
              {busy ? "Please wait…" : "Accept invitation"}</button>
          </> : <p>Use the email your authority invited. If you already accepted, your enrolment appears below. Otherwise, ask the authority for a fresh invitation.</p>}
          <button type="button" className={styles.linkButton} disabled={busy} onClick={() => { clearToken(token); setActionError(""); }}>Dismiss invitation</button>
        </section>}
        {reviewBackend && workspace.guardian_enrolments.length > 0 && !workspace.staff_mfa_required ?
          <ReportingHome userId={user.id} enrolments={workspace.guardian_enrolments}/> :
          <section className={styles.card}>
            <h2>{workspace.staff_mfa_required ? "Verify your staff access" : "Your authority enrolments"}</h2>
            {workspace.staff_mfa_required ? <p>Use your authenticator to continue to your authority workspace.</p> :
              workspace.guardian_enrolments.length ? <ul className={styles.list}>
                {workspace.guardian_enrolments.map(e => <li key={e.id}>
                  <h3>{e.learner_label}</h3><p>Account holder · {e.authority_name}</p><p>Your role · Authorised respondent</p>
                </li>)}
              </ul> : <p>No active enrolments are linked to this sign-in. Your authority can issue a personal invitation.</p>}
          </section>}
        {(workspace.authorities.length > 0 || workspace.staff_mfa_required) && <a className={styles.secondary} href="/authority-service/office">Open the authority office</a>}
        {reviewBackend && <a className={styles.regional} href="/authority-service/tasmania">Tasmania applications and referrals</a>}
      </>}
  </>;
}

export default function AuthorityAccess({ openOffice, stagingAccountLogin = false }: { openOffice: boolean; stagingAccountLogin?: boolean }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [invitation, setInvitation] = useState<{ token: string; invalid: boolean } | null>(null);
  const pending = useRef<{ token: string; invalid: boolean } | null>(null);
  useEffect(() => {
    pending.current ??= readInvitation();
    if (!hasSupabaseEnv) return;
    const onInviteLink = () => {
      if (!new URLSearchParams(window.location.hash.slice(1)).has("invite")) return;
      pending.current = readInvitation();
      setInvitation(pending.current);
    };
    window.addEventListener("hashchange", onInviteLink);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setInvitation(pending.current);
      setUser(session?.user ?? null);
    });
    return () => {
      window.removeEventListener("hashchange", onInviteLink);
      subscription.unsubscribe();
    };
  }, []);
  // Resolve tab-local invitations before continuing to the staff login.
  const toOffice = openOffice && !!invitation && !invitation.token && !invitation.invalid;
  const accountLogin = toOffice ? "/login?next=%2Fauthority-service%2Foffice" : "/login?next=%2Fauthority-service%2Faccess";
  useEffect(() => {
    if (hasSupabaseEnv && (stagingAccountLogin || liveBackend) && toOffice && user === null) {
      router.replace(accountLogin);
    }
  }, [accountLogin, router, stagingAccountLogin, toOffice, user]);
  const clearToken = useCallback((expectedToken: string) => {
    if (pending.current?.token !== expectedToken) return;
    try { sessionStorage.removeItem(invitationKey); } catch { /* Storage may be disabled. */ }
    pending.current = { token: "", invalid: false };
    setInvitation(pending.current);
  }, []);

  return <main className={styles.portal} data-ml-ui="access" data-reporting={!!user && !toOffice}>
    <header className={styles.header}><MyLearnaIdentity descriptor={false} /><h1>{toOffice ? "Governance" : user ? "Family reporting" : "Account access"}</h1></header>
    {invitation?.invalid && <p role="alert" className={styles.error}>This invitation link is incomplete. Ask your authority to resend it.</p>}
    {!hasSupabaseEnv ? <p role="status">Authority sign-in is currently unavailable.</p>
      : !invitation || user === undefined ? <p role="status">Opening secure sign-in…</p>
      : user ? <SignedIn key={user.id + (user.email ?? "")} user={user} token={invitation.token} openOffice={openOffice} clearToken={clearToken} />
      : liveBackend || stagingAccountLogin ? <section className={styles.card}>
        <h2>{toOffice ? "Opening staff sign-in…" : "Sign in to MyLearna"}</h2>
        {!toOffice && <p>Use the email address linked to your authority account. Use fictional learner records only.</p>}
        <a className={styles.primary} href={accountLogin}>Continue to MyLearna sign-in</a>
      </section>
      : <SignIn invitationToken={invitation.token} />}
  </main>;
}
