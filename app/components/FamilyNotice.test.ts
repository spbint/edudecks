// @vitest-environment jsdom
import {readFileSync} from "node:fs";
import {it,expect,vi} from "vitest";
const read=(p:string)=>readFileSync(p,"utf8");

it("disables public tracking even with an analytics destination configured",async()=>{
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY","fixture");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST","https://example.invalid");
  const send=vi.fn();
  vi.stubGlobal("fetch",send);
  vi.stubGlobal("gtag",send);
  vi.stubGlobal("navigator",{sendBeacon:send});
  try {
    window.history.replaceState({}, "", "/demo?source=sample");
    const analytics=await import("@/lib/clean/analytics/productAnalytics");
    const pub=await import("@/app/lib/publicAnalytics");
    expect(analytics.optionalFamilyAnalytics()).toBe(false);
    analytics.identifyProductUser("fixture");
    analytics.trackProductEvent("sample");
    pub.trackPublicAcquisitionEvent("public_demo_started","/demo");
    expect(send).not.toHaveBeenCalled();
    expect(localStorage.getItem(analytics.PRODUCT_ANALYTICS_DISTINCT_ID_KEY)).toBeNull();
    expect(sessionStorage.getItem(pub.PUBLIC_SOURCE_STORAGE_KEY)).toBeNull();
    expect(read("app/components/ApplicationSurface.tsx")).not.toMatch(/googletagmanager|GoogleAdsTag|MetaPixel|GoogleAnalyticsPageTracker/);
  } finally {vi.unstubAllEnvs();vi.unstubAllGlobals();}
});
it("keeps the draft and family protections visible",()=>{
  expect(read("app/components/FamilyNotice.tsx")).toContain("no effective date");
  for(const term of ["Singapore","United States","complaints","correction","Backup copies"]) expect(read("app/privacy/page.tsx")).toContain(term);
  for(const term of ["Australian Consumer Law","statutory reminders","separate choice","closure"]) expect(read("app/terms/page.tsx")).toContain(term);
  expect(read("app/components/EmailAuthPage.tsx")).toContain("Privacy, access and complaints");
});
it("explains partial learner removal before confirmation",()=>{
 const profile=read("app/components/clean/CleanProfileWorkspace.tsx");
 const warning=profile.indexOf("Family files, plans and calendar items may remain");
 expect(warning).toBeGreaterThan(0);
 expect(warning).toBeLessThan(profile.indexOf("await deleteCleanLearner("));
 expect(read("app/privacy/page.tsx")).toContain("can remain without the learner link");
});
