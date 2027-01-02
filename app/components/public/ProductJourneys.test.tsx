// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Home from "@/app/page";
import Homeschool from "@/app/homeschool/page";
import Governance from "@/app/governance/page";

vi.mock("server-only", () => ({}));
const backend = vi.hoisted(() => ({ reviewBackend: true, liveBackend: false }));
vi.mock("@/lib/authority-enrolment/review-backend", () => backend);

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  backend.reviewBackend = true;
  backend.liveBackend = false;
});

const link = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("gives both audiences a direct route from navigation and their own tile", () => {
  render(<Home />);
  expect(link("For families")).toBe("/homeschool");
  expect(link("Explore Homeschool")).toBe("/homeschool");
  expect(link("For authorities")).toBe("/governance");
  expect(link("Explore Governance")).toBe("/governance");
  expect(document.querySelectorAll("article")).toHaveLength(2);
  expect(document.querySelector('a[href="/signup"]')).toBeNull();
});

it.each([
  [false, "true", false],
  [true, "false", false],
  [true, "true", true],
] as const)("offers staff sign-in only with backend %s and feature %s", (known, flag, enabled) => {
  backend.reviewBackend = known;
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("AUTHORITY_ENROLMENT_ENABLED", flag);
  render(<Home />);
  const dialog = document.querySelector("dialog")!;
  dialog.showModal = () => dialog.setAttribute("open", "");
  dialog.close = () => dialog.removeAttribute("open");
  click("Sign in");
  expect(screen.getByRole("dialog")).toBe(dialog);
  expect(link("Family sign-in")).toBe("/login");
  const staff = dialog.querySelector("a[href^='/authority-service']");
  if (enabled) {
    expect(staff?.getAttribute("href")).toBe("/authority-service/access?next=office");
    expect(staff?.getAttribute("rel")).toBe("noreferrer");
  } else {
    expect(staff).toBeNull();
    expect(link("Contact MyLearna")).toBe("/contact");
  }
  click("Close");
  expect(dialog.open).toBe(false);
});

it.each([
  [true, "main", "private-pilot", true],
  [true, "main", "true", false],
  [true, "preview", "private-pilot", false],
  [false, "main", "private-pilot", false],
] as const)(
  "respects the production access gate for live=%s branch=%s flag=%s",
  (live, branch, flag, expected) => {
    backend.liveBackend = live;
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", branch);
    vi.stubEnv("AUTHORITY_ENROLMENT_ENABLED", flag);
    render(<Governance />);
    expect(!!document.querySelector("dialog a[href='/authority-service/access?next=office']")).toBe(expected);
    expect(document.querySelector("main a[href^='/authority-service']")).toBeNull();
  },
);

it.each([undefined, "paused", "open"])(
  "keeps production registration paused even if a staging flag is set to %s",
  (flag) => {
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION", flag);
    render(<Homeschool />);
    expect(document.querySelector("a[href='/signup']")).toBeNull();
    expect(screen.getByText(/New registrations remain paused/)).toBeTruthy();
    expect(link("Try a family capture")).toContain("view=capture");
    expect(link("Explore the demo portfolio")).toContain("view=portfolio");
    expect(link("See Alex’s week")).toContain("view=week");
  },
);

it("moves from capture to portfolio and reporting, then restarts", () => {
  render(<Homeschool />);
  click("Next · Capture");
  expect(screen.getByText("Alex’s journal")).toBeTruthy();
  click("Portfolio");
  expect(screen.getByText(/Alex showed 34/)).toBeTruthy();
  click("Next · Report");
  expect(screen.getByText("Report excerpt")).toBeTruthy();
  click("Start again");
  expect(screen.getByText("Make 34 with blocks")).toBeTruthy();
  expect(link("Exit preview")).toBe("/");
});

it("ends the fictional case at independent review without sending evidence or approving", () => {
  render(<Governance />);
  click("Next · Evidence");
  expect(screen.getByText("One sample")).toBeTruthy();
  click("Next · Follow-up");
  expect(screen.getByText("Clarify the level of support")).toBeTruthy();
  click("Next · Review");
  expect(screen.getByText("Pending review")).toBeTruthy();
  expect(screen.getByText(/No decision has been made/)).toBeTruthy();
  expect(
    document.querySelector("main :is(form, input, a[href^='/authority-service'], a[href='/signup'])"),
  ).toBeNull();
  expect(link("Enquire about Governance")).toMatch(/^mailto:hello@mylearna\.com/);
  expect(link("Exit preview")).toBe("/");
  click("Start again");
  expect(screen.getByRole("button", { name: "Application" }).getAttribute("aria-pressed")).toBe("true");
});
