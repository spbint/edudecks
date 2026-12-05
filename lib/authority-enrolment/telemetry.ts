import type { Breadcrumb, Event } from "@sentry/nextjs";
import { isAuthorityServicePath } from "./privacy";

// Sentry receives both literal URLs and transaction names such as "POST /api/…".
function referencesAuthority(value: unknown) {
  return typeof value === "string" &&
    (/\/authority-service(?:[/?#\s)]|$)/i.test(value) || /\/rest\/v1\/rpc\/authority_/i.test(value));
}

function onAuthorityPage() {
  return typeof window !== "undefined" && isAuthorityServicePath(window.location.pathname);
}

export function authoritySafeBreadcrumb(crumb: Breadcrumb) {
  if (onAuthorityPage() || [crumb.data?.url, crumb.data?.from, crumb.data?.to].some(referencesAuthority)) return null;
  return crumb;
}

export function authoritySafeEvent<T extends Pick<Event, "request" | "transaction" | "contexts" | "spans">>(event: T): T | null {
  if (onAuthorityPage()) return null;
  const trace = event.contexts?.trace?.data;
  if ([event.request?.url, event.transaction, trace?.["http.route"], trace?.["url.path"], trace?.["url.full"]].some(referencesAuthority)) return null;
  if (event.spans?.some(span =>
    [span.description, span.data?.["url.path"], span.data?.["url.full"], span.data?.["http.url"]].some(referencesAuthority),
  )) return null;
  return event;
}
