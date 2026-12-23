import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { config, proxy } from "../../proxy";
import { authorityDocumentPolicy, isAuthorityServicePath } from "./privacy";
import { authoritySafeBreadcrumb, authoritySafeEvent } from "./telemetry";

describe("authority document privacy", () => {
  it("recognises portal pages and API requests without changing similar legacy or public routes", () => {
    for (const path of ["/authority-service", "/authority-service/access#invite=example", "/api/authority-service/sign-in"]) {
      expect(isAuthorityServicePath(path)).toBe(true);
    }
    for (const path of ["/authority", "/authority-service-guides", "/my-reports", "/"]) expect(isAuthorityServicePath(path)).toBe(false);
    expect(config.matcher.filter(path => !path.startsWith("/my-"))).toEqual(["/authority-service/:path*", "/api/authority-service/:path*"]);
    expect(config.matcher).toContain("/my-profile");
    const family = proxy(new NextRequest("https://example.org/my-profile"));
    expect(family.headers.get("content-security-policy")).toBeNull();
    expect(family.headers.get("x-middleware-request-x-mylearna-family-return")).toBe("/my-profile");
  });

  it("sends restrictive response headers and passes the same fresh nonce to the Next renderer", () => {
    const request = new NextRequest("https://example.org/authority-service/access");
    const response = proxy(request);
    const policy = response.headers.get("content-security-policy");
    expect(policy?.split("; ")).toContain("form-action 'none'");
    expect(policy).toMatch(/script-src 'self' 'nonce-[^']+'/);
    expect(policy).toBe(response.headers.get("x-middleware-request-content-security-policy"));
    expect(policy).not.toBe(proxy(request).headers.get("content-security-policy"));
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
  });

  it("limits connections to the same origin and configured Supabase origin", () => {
    const csp = authorityDocumentPolicy("sample", "https://project.example.org/backend/");
    expect(csp.split("; ").find(rule => rule.startsWith("connect-src"))).toBe("connect-src 'self' https://project.example.org");
    expect(csp).not.toMatch(/unsafe-eval|facebook|google|sentry/i);
    expect(authorityDocumentPolicy("sample").split("; ")).toContain("connect-src 'self'");
    expect(authorityDocumentPolicy("sample", "http://insecure.example").split("; ")).toContain("connect-src 'self'");
  });

  it("drops private request errors, traces and navigation breadcrumbs without affecting ordinary telemetry", () => {
    expect(authoritySafeEvent({ request: { url: "https://example.org/authority-service/office" } })).toBeNull();
    expect(authoritySafeEvent({ transaction: "POST /api/authority-service/sign-in" })).toBeNull();
    expect(authoritySafeEvent({ transaction: "POST /homepage", contexts: { trace: { trace_id: "a", span_id: "b", data: { "http.route": "/authority-service/access" } } } })).toBeNull();
    expect(authoritySafeEvent({ spans: [{ trace_id: "f", span_id: "s", start_timestamp: 1, data: {}, description: "POST https://example.test/rest/v1/rpc/authority_claim" }] })).toBeNull();
    expect(authoritySafeBreadcrumb({ data: { to: "/authority-service/access#invite=secret" } })).toBeNull();
    expect(authoritySafeEvent({ transaction: "GET /my-reports" })).toEqual({ transaction: "GET /my-reports" });
  });
});
