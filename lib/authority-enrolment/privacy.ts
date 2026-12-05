// Authority reporting pages share a host with public acquisition pages.
// Only the authority service and its own API receive this document policy.
export function isAuthorityServicePath(pathname: string | null | undefined): boolean {
  return /^\/(?:api\/)?authority-service(?:\/|[?#]|$)/i.test(pathname ?? "");
}

export function authorityDocumentPolicy(nonce: string, supabaseUrl?: string, development = false) {
  const connections = ["'self'"];
  if (supabaseUrl && URL.canParse(supabaseUrl)) {
    const backend = new URL(supabaseUrl);
    if (backend.protocol === "https:" || (development && backend.protocol === "http:")) {
      connections.push(backend.origin);
    }
  }

  return [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "'" + (development ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "connect-src " + connections.join(" "),
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
  ].join("; ");
}
