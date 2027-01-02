"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { normalizeAuthNextPath } from "@/lib/authRedirect";
import { rememberPendingMarketplaceDestination } from "@/lib/authPendingMarketplaceDestination";
import { resolveWorkspace, type Product, type EntryPrompt } from "@/lib/auth/workspaceAccess";
import { EntryPanel, GovernanceFrame, GovernanceLoading } from "@/app/authority-service/GovernanceFrame";
import WorkspaceChoice from "@/app/components/WorkspaceChoice";
import { markPendingProductEntry, trackAuthEvent } from "@/lib/authAnalytics";

type CallbackErrorKind = "none" | "missing-pkce" | "expired-link" | "generic";

function safe(value: unknown) {
  return String(value ?? "").trim();
}

function parseHashParams() {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.hash.replace(/^#/, ""));
}

function parseNumber(value?: string | null) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function isMissingPkceError(error: unknown) {
  const message = safe((error as { message?: unknown })?.message).toLowerCase();
  return (
    message.includes("pkce") ||
    message.includes("code verifier") ||
    message.includes("verifier not found") ||
    message.includes("both auth code and code verifier should be non-empty")
  );
}

function readErrorCode(error: unknown) {
  return safe((error as { code?: unknown })?.code).toLowerCase();
}

function isExpiredOrUsedLinkError(error: unknown) {
  const message = safe((error as { message?: unknown })?.message).toLowerCase();
  const errorCode = readErrorCode(error);

  return (
    errorCode === "otp_expired" ||
    errorCode === "flow_state_expired" ||
    errorCode === "flow_state_not_found" ||
    errorCode === "session_expired" ||
    errorCode === "bad_code_verifier" ||
    message.includes("expired") ||
    message.includes("already used") ||
    message.includes("flow state") ||
    message.includes("bad code verifier")
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<GovernanceLoading shared />}>
      <AuthCallbackPageContent />
    </Suspense>
  );
}

function AuthCallbackPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [prompt, setPrompt] = useState<EntryPrompt | null>(null);
  const [errorKind, setErrorKind] = useState<CallbackErrorKind>("none");
  const mounted = useRef(false);
  const redirecting = useRef(false);
  const started = useRef(false);
  const [requestedNextPath] = useState(() => normalizeAuthNextPath(searchParams.get("next"), "/my-day"));
  const errorParam = useMemo(() => safe(searchParams.get("error")), [searchParams]);
  const errorDescription = useMemo(() => safe(searchParams.get("error_description")), [searchParams]);
  const codeParam = useMemo(() => safe(searchParams.get("code")), [searchParams]);
  const accessTokenParam = useMemo(() => safe(searchParams.get("access_token")), [searchParams]);
  const refreshTokenParam = useMemo(() => safe(searchParams.get("refresh_token")), [searchParams]);
  const loginHref = useMemo(
    () => `/login?next=${encodeURIComponent(requestedNextPath)}`,
    [requestedNextPath],
  );

  const finish = useCallback(
    async (selection?: Product) => {
      if (redirecting.current) return;
      redirecting.current = true;
      setPrompt(null);
      const decision = await resolveWorkspace(requestedNextPath, selection);
      if (!mounted.current) return;
      if (decision.kind !== "open") {
        redirecting.current = false;
        setPrompt(decision);
        return;
      }
      if (decision.path === "/my-settings" && decision.path !== requestedNextPath) {
        rememberPendingMarketplaceDestination(requestedNextPath);
      }
      trackAuthEvent("auth_session_ready", { route: decision.path, challengeType: "magic_link" });
      markPendingProductEntry({
        journey: "login",
        challengeType: "magic_link",
        destination: decision.path,
      });
      router.replace(decision.path);
    },
    [requestedNextPath, router],
  );

  useEffect(() => {
    mounted.current = true;
    async function completeAuth() {
      try {
        trackAuthEvent("auth_callback_entered", { route: "/auth/callback" });
        if (errorParam) {
          throw new Error(errorDescription || errorParam);
        }

        const hashParams = parseHashParams();
        // A role choice can stay on screen. Remove single-use callback credentials first.
        window.history.replaceState(window.history.state, "", window.location.pathname);
        const hashAccessToken = safe(hashParams.get("access_token"));
        const hashRefreshToken = safe(hashParams.get("refresh_token"));
        const hashExpiresIn = parseNumber(hashParams.get("expires_in"));
        const hashExpiresAt = parseNumber(hashParams.get("expires_at"));
        const hashTokenType = safe(hashParams.get("token_type"));
        const hashProviderToken = safe(hashParams.get("provider_token"));
        const hashProviderRefresh = safe(hashParams.get("provider_refresh_token"));

        if (codeParam) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(codeParam);
          if (exchangeError) {
            throw exchangeError;
          }
        } else {
          const accessToken = hashAccessToken || accessTokenParam;
          const refreshToken = hashRefreshToken || refreshTokenParam;

          if (accessToken && refreshToken) {
            const sessionPayload: Record<string, unknown> = {
              access_token: accessToken,
              refresh_token: refreshToken,
            };
            if (hashExpiresIn !== undefined) {
              sessionPayload.expires_in = hashExpiresIn;
            }
            if (hashExpiresAt !== undefined) {
              sessionPayload.expires_at = hashExpiresAt;
            }
            if (hashTokenType) {
              sessionPayload.token_type = hashTokenType;
            }
            if (hashProviderToken) {
              sessionPayload.provider_token = hashProviderToken;
            }
            if (hashProviderRefresh) {
              sessionPayload.provider_refresh_token = hashProviderRefresh;
            }

            const { error: sessionError } = await supabase.auth.setSession(sessionPayload as never);
            if (sessionError) {
              throw sessionError;
            }
          }
        }

        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session) {
          throw new Error("We could not complete sign-in from that link. Please try again.");
        }

        if (mounted.current) await finish();
      } catch (authError: unknown) {
        if (!mounted.current) return;
        if (isMissingPkceError(authError)) {
          trackAuthEvent("auth_callback_missing_pkce", {
            route: "/auth/callback",
            resultReason: "missing_pkce",
          });
          // Another tab may already have exchanged this link. Require the same
          // server-side session and membership checks as the normal callback.
          for (let attempt = 0; attempt < 4 && mounted.current; attempt++) {
            const session = await supabase.auth.getSession().catch(() => null);
            if (session?.data.session?.user) {
              if (!mounted.current) return;
              trackAuthEvent("auth_callback_reconciled", {
                route: "/auth/callback",
                resultReason: "missing_pkce",
              });
              await finish();
              return;
            }
            await new Promise((resolve) => window.setTimeout(resolve, 250));
          }
          if (mounted.current) setErrorKind("missing-pkce");
        } else if (isExpiredOrUsedLinkError(authError)) {
          trackAuthEvent("auth_callback_expired", {
            route: "/auth/callback",
            resultReason: "expired_code",
          });
          setErrorKind("expired-link");
        } else {
          trackAuthEvent("auth_callback_failed", { route: "/auth/callback", resultReason: "unknown" });
          setErrorKind("generic");
        }
      }
    }
    if (!started.current) {
      started.current = true;
      void completeAuth();
    }
    return () => {
      mounted.current = false;
    };
  }, [finish, errorParam, errorDescription, codeParam, accessTokenParam, refreshTokenParam]);

  if (prompt) return <WorkspaceChoice prompt={prompt} onChoose={finish} />;
  if (errorKind === "none")
    return <GovernanceLoading shared message="Checking your workspace access…" />;
  return (
    <GovernanceFrame shared>
      <EntryPanel icon="mail" label="Secure sign-in">
        <h1>{errorKind === "missing-pkce" ? "Continue in this browser" : "Sign in again"}</h1>
        <p role="alert">
          {errorKind === "missing-pkce"
            ? "Open the link in the browser where you requested it, or sign in here."
            : errorKind === "expired-link"
              ? "This sign-in link has expired or has already been used. Request a new one to continue."
              : "We couldn’t complete your sign-in. Try again from the sign-in page."}
        </p>
        <a href={loginHref} rel="noreferrer">
          Back to sign-in
        </a>
      </EntryPanel>
    </GovernanceFrame>
  );
}
