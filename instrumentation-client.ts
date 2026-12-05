import * as Sentry from "@sentry/nextjs";
import { isAuthorityServicePath } from "./lib/authority-enrolment/privacy";
import { authoritySafeBreadcrumb, authoritySafeEvent } from "./lib/authority-enrolment/telemetry";

const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();

if (!isAuthorityServicePath(window.location.pathname)) {
  Sentry.init({
    dsn: sentryDsn,
    enabled: Boolean(sentryDsn),
    sendDefaultPii: false,
    tracesSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? "0.1"),
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    beforeSend: authoritySafeEvent,
    beforeSendTransaction: authoritySafeEvent,
    beforeBreadcrumb: authoritySafeBreadcrumb,
  });
}

export function onRouterTransitionStart(href: string, navigationType: string) {
  if (isAuthorityServicePath(window.location.pathname) || isAuthorityServicePath(new URL(href, window.location.href).pathname)) return;
  Sentry.captureRouterTransitionStart(href, navigationType);
}
