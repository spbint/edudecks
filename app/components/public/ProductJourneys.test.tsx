// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Home from "@/app/page";
import Homeschool from "@/app/homeschool/page";
import Governance from "@/app/governance/page";

vi.mock("server-only", () => ({}));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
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

it.each([Home, Homeschool, Governance])("uses one sign-in before choosing a workspace", (Page) => {
  render(<Page/>);
  expect(link("Sign in")).toBe("/login");
  expect(document.querySelector("dialog")).toBeNull();
  expect(document.querySelector('a[href^="/authority-service"]')).toBeNull();
  expect(screen.queryByText("Choose your workspace")).toBeNull();
});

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
