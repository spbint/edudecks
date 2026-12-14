import { NextResponse, type NextRequest } from "next/server";
import { authorityDocumentPolicy } from "./lib/authority-enrolment/privacy";

// Keep all other pages on the existing rendering and caching path. The authority
// pages are dynamic so their Next bootstrap scripts can receive a per-request nonce.
export const config = {
  matcher: ["/authority-service/:path*", "/api/authority-service/:path*"],
};

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = authorityDocumentPolicy(nonce, process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NODE_ENV === "development");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}
