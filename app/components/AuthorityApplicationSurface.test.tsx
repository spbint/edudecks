import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("@/app/components/GoogleAnalyticsPageTracker", () => ({ default: () => "page-tracker" }));
vi.mock("@/app/components/GoogleAdsTag", () => ({ default: () => "ads-provider" }));
vi.mock("@/app/components/MetaPixel", () => ({ default: () => "pixel-provider" }));
vi.mock("@/app/components/clean/analytics/PwaAnalyticsProvider", () => ({ default: () => "pwa-provider" }));
vi.mock("@/app/components/AuthUserProvider", () => ({ AuthUserProvider: ({children}: {children: React.ReactNode}) => <div data-family-auth>{children}</div> }));
vi.mock("@/app/components/clean/guidance/GuidanceProvider", () => ({ GuidanceProvider: ({children}: {children: React.ReactNode}) => <div data-guidance>{children}</div> }));

import ApplicationSurface from "./ApplicationSurface";

function render(pathname: string) {
  route.pathname = pathname;
  return renderToStaticMarkup(
    <ApplicationSurface guidanceLauncher="guided-tour" structuredData="public-schema">
      <main>Page content</main>
    </ApplicationSurface>,
  );
}
describe("authority privacy boundary at first render", () => {
  it("emits only the page before hydration on authority entry paths", () => {
    for (const url of ["/authority-service/access", "/authority-service/office"]) {
      expect(render(url)).toBe("<main>Page content</main>");
    }
  });
  it("preserves the public measurement script, providers and ordinary body on existing routes", () => {
    const markup = render("/");
    for (const expected of ["googletagmanager.com", "page-tracker", "pwa-provider", "pixel-provider", "ads-provider", "public-schema", "guided-tour", "data-family-auth", "<main>Page content</main>"]) {
      expect(markup).toContain(expected);
    }
  });
});
