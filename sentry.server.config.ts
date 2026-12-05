import * as Sentry from "@sentry/nextjs";
import { authoritySafeBreadcrumb, authoritySafeEvent } from "./lib/authority-enrolment/telemetry";

const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();

Sentry.init({
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  sendDefaultPii: false,
  beforeSend: authoritySafeEvent,
  beforeSendTransaction: authoritySafeEvent,
  beforeBreadcrumb: authoritySafeBreadcrumb,
  tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.1"),
});
