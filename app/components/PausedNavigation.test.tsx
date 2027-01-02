import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Contact from "../contact/page";
import About from "../about/page";
import Guide from "../get-started/page";
import Privacy from "../privacy/page";
import Terms from "../terms/page";

const mobile = vi.hoisted(() => ({ value: false }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("./useIsMobile", () => ({ default: () => mobile.value }));

describe.each([false, true])("paused registration, mobile=%s", (compact) => {
  it.each([Contact, About, Guide, Privacy, Terms])("renders demo navigation for %s", (Page) => {
    mobile.value = compact;
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain('href="/demo?source=');
    expect(html).toContain('href="/homeschool"');
    expect(html).toContain('href="/governance"');
    expect(html).not.toMatch(/start free|href="\/(start-free|signup)/i);
  });
  it("offers email without collecting or discarding messages", () => {
    mobile.value = compact;
    const html = renderToStaticMarkup(<Contact />);
    expect(html).toContain('href="mailto:hello@mylearna.com"');
    expect(html).toContain('href="/login"');
    expect(html).not.toMatch(/<textarea|<input|<form|message has been noted/i);
    expect(html).toContain("sign-in codes");
  });
});

it("keeps the legacy registration redirect metadata accurate during the pause", async () => {
  const { metadata } = await import("../start-free/layout");
  expect(metadata.title).toBe("Registration status | MyLearna Homeschool");
  expect(metadata.description).not.toMatch(/create a free|start free/i);
});
