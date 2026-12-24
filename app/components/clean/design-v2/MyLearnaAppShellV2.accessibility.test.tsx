// @vitest-environment jsdom

import React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const router = { prefetch: vi.fn(), replace: vi.fn() };
let routeQuery = "";
const mobileMediaQuery = {
  matches: true,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
};

vi.mock("next/image", () => ({
  default: () => <div />,
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/my-day",
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(routeQuery),
}));

vi.mock("@/app/components/AuthUserProvider", () => ({
  useAuthUser: () => ({ user: { id: "user-1", email: "parent@example.test" } }),
}));

vi.mock("@/app/components/clean/CleanFamilyWorkspaceProvider", () => ({
  useCleanFamilyWorkspace: () => ({
    loading: false,
    setupLoading: false,
    error: null,
    schemaMissing: false,
    profile: { id: "family-1" },
    learners: [{ id: "learner-1" }],
  }),
}));

vi.mock("@/lib/clean/setup/familySetupRouteGuard", () => ({
  getFamilySetupRedirectPath: () => null,
  isFamilyProfileRoute: () => false,
  shouldHoldForFamilySetup: () => false,
}));

vi.mock("@/app/components/clean/analytics/ProductAnalyticsProvider", () => ({ default: () => null }));
vi.mock("@/app/components/clean/CleanAccountMenu", () => ({ default: () => <button type="button">Account menu</button> }));
vi.mock("@/app/components/clean/CleanCommunityNotificationsMenu", () => ({ default: () => null }));
vi.mock("@/app/components/clean/ReportProblemButton", () => ({ default: () => null }));
vi.mock("@/app/components/clean/guidance/GuidedStartFamilySetup", () => ({ default: () => null }));

import MyLearnaAppShellV2 from "./MyLearnaAppShellV2";

function renderShell() {
  return render(<MyLearnaAppShellV2><p>Page content</p></MyLearnaAppShellV2>);
}

describe("MyLearna mobile More navigation accessibility", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    routeQuery = "";
    router.prefetch.mockReset();
    router.replace.mockReset();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockReturnValue(mobileMediaQuery),
    });
  });

  it("opens an accessible modal and moves focus to its Close control", async () => {
    renderShell();

    const more = screen.getByRole("button", { name: "Open More navigation", hidden: true });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);

    const dialog = await screen.findByRole("dialog", { hidden: true });
    const close = screen.getByRole("button", { name: "Close", hidden: true });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-labelledby")).toBe("mylearna-mobile-more-title");
    expect(more.getAttribute("aria-controls")).toBe("mylearna-mobile-more-navigation");
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(close);
  });

  it("closes with Close or Escape and restores focus to the More trigger", async () => {
    renderShell();
    const more = screen.getByRole("button", { name: "Open More navigation", hidden: true });

    fireEvent.click(more);
    fireEvent.click(await screen.findByRole("button", { name: "Close", hidden: true }));
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).toBeNull());
    expect(document.activeElement).toBe(more);

    fireEvent.click(more);
    await screen.findByRole("dialog", { hidden: true });
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).toBeNull());
    expect(document.activeElement).toBe(more);
  });

  it("contains Tab navigation and closes normally when a destination is selected", async () => {
    renderShell();

    fireEvent.click(screen.getByRole("button", { name: "Open More navigation", hidden: true }));
    const close = await screen.findByRole("button", { name: "Close", hidden: true });
    const lastLink = screen.getByRole("link", { name: "Help and feedback", hidden: true });

    lastLink.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastLink);

    const dialog = within(screen.getByRole("dialog", { hidden: true }));
    expect(dialog.getByRole("link", { name: /My Settings/, hidden: true })).toBeTruthy();
    const account = dialog.getByRole("link", { name: "Account", hidden: true });
    expect(account.getAttribute("href")).toBe("/my-profile");
    fireEvent.click(account);
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).toBeNull());
  });

  it("opens the quick form from all three menus with the same learner and return URL", async () => {
    routeQuery = "learner_id=learner-1&date=2026-11-12";
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Open More navigation", hidden: true }));
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="/my-capture?"]'));
    expect(links).toHaveLength(3);
    for (const link of links) {
      const url = new URL(link.href);
      expect(url.searchParams.get("mode")).toBe("quick");
      expect(url.searchParams.get("learner_id")).toBe("learner-1");
      expect(url.searchParams.get("returnTo")).toBe(`/my-day?${routeQuery}`);
    }
  });

  it.each([
    ["learner_id=learner-1", "learner-1"],
    ["learnerId=learner-1", "learner-1"],
    ["learner_id=unknown", null],
    ["learnerId=unknown", null],
  ] as const)("validates the learner on both calendar links for %s", async (query, expected) => {
    routeQuery = query;
    renderShell();
    const sidebar = screen.getByRole("navigation", { name: "MyLearna sections", hidden: true });
    fireEvent.click(screen.getByRole("button", { name: "Open More navigation", hidden: true }));
    const drawer = await screen.findByRole("dialog", { hidden: true });
    for (const menu of [sidebar, drawer]) {
      const links = menu.querySelectorAll<HTMLAnchorElement>('a[href^="/my-calendar"]');
      expect(links).toHaveLength(1);
      const url = new URL(links[0].href);
      expect(url.pathname).toBe("/my-calendar");
      expect(url.searchParams.getAll("learner_id")).toEqual(expected ? [expected] : []);
      expect(url.searchParams.has("learnerId")).toBe(false);
    }
  });

  it("uses the same ordered family destinations in the sidebar and mobile drawer", async () => {
    renderShell();
    const sidebar = screen.getByRole("navigation", { name: "MyLearna sections", hidden: true });
    const destinations = ["/my-day", "/my-calendar", "/my-capture", "/my-portfolio", "/my-learna", "/my-reports", "/my-settings"];
    const hrefs = (container: HTMLElement) => Array.from(container.querySelectorAll("a")).map((link) => new URL(link.href).pathname);
    expect(hrefs(sidebar)).toEqual(destinations);
    expect(sidebar.querySelector('[href^="/my-calendar"]')?.getAttribute("aria-current")).toBeNull();
    expect(sidebar.querySelector('[href^="/my-day"]')?.getAttribute("aria-current")).toBe("page");
    const desktopPlan = within(sidebar).getByRole("button", { name: "My Plan", hidden: true });
    fireEvent.click(desktopPlan);
    expect(sidebar.querySelector('[href^="/my-day"]')).toBeNull();
    fireEvent.click(desktopPlan);
    expect(hrefs(sidebar)).toEqual(destinations);

    fireEvent.click(screen.getByRole("button", { name: "Open More navigation", hidden: true }));
    const dialog = await screen.findByRole("dialog", { hidden: true });
    expect(hrefs(dialog)).toEqual([...destinations, "/my-profile", "/my-community"]);
    expect(dialog.querySelectorAll('[href^="/my-calendar"]')).toHaveLength(1);
    expect(dialog.querySelector('[href^="/my-pathways"]')).toBeNull();
    expect(dialog.querySelector('[href^="/my-resources"]')).toBeNull();
    const mobilePlan = within(dialog).getByRole("button", { name: "My Plan", hidden: true });
    fireEvent.click(mobilePlan);
    expect(dialog.querySelector('[href^="/my-day"]')).toBeNull();
    fireEvent.click(mobilePlan);
    expect(hrefs(dialog)).toEqual([...destinations, "/my-profile", "/my-community"]);
    fireEvent.click(dialog.querySelector('[href^="/my-calendar"]')!);
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).toBeNull());
  });
});
