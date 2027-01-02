import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Contact from "../contact/page";
import About from "../about/page";
import Guide from "../get-started/page";
import Pricing from "../pricing/page";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("./useIsMobile", () => ({ default: () => false }));
afterEach(() => vi.unstubAllEnvs());
for (const state of [undefined, "paused", "open"]) {
  it.each([Contact, About, Guide, Pricing])("registration copy for "+state+" on %s", (Page) => {
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION",state);
    const html = renderToStaticMarkup(<Page />);
    expect(html.includes("New registrations are paused.")).toBe((Page === About || Page === Pricing) && state !== "open");
    expect(html).toContain('href="/demo?source=');
  });
}
