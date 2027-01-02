// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ReportingHome from "./ReportingHome";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabaseClient", () => ({ supabase: { rpc } }));
vi.mock("@/lib/authority-enrolment/review-backend", () => ({
  reviewBackend: true,
}));
const first = "aaaa1111-0000-4000-8000-000000000001";
const second = "bbbb1111-0000-4000-8000-000000000002";
const enrolments = [
  { id: first, learner_label: "Avery", authority_name: "North" },
  { id: second, learner_label: "Morgan", authority_name: "South" },
];
const rows = [
  {
    id: first,
    role: "guardian",
    state: "asked",
    focus: "Counting",
    due: "2020-01-01",
  },
  { id: second, role: "guardian", state: "done", focus: "Poems" },
  { id: first, role: "officer", state: "ready", focus: "Internal notes" },
  { id: "third", role: "guardian", state: "waiting", focus: "Other household" },
];
afterEach(() => {
  cleanup();
  rpc.mockReset();
});
it("shows only linked guardian requests, sorted by action, with links to the family view", async () => {
  rpc.mockResolvedValue({ data: rows });
  render(<ReportingHome userId="u" enrolments={enrolments} />);
  const link = await screen.findByRole("link", {
    name: /Avery.*Reply to officer/,
  });
  expect(link.getAttribute("href")).toBe(
    "/authority-service/review?authority=family#case=" + first,
  );
  expect(document.body.textContent).not.toMatch(
    /Overdue|Internal notes|Other household/,
  );
  fireEvent.click(screen.getByRole("button", { name: "Needs a response (1)" }));
  expect(screen.queryByText("Morgan")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "All (2)" }));
  expect(screen.getByText("Morgan")).toBeTruthy();
  for (const key of ["messages", "registrations", "requests"]) {
    expect(
      document.querySelector(
        'a[href="/authority-service/review?authority=family#' + key + '"]',
      ),
    ).toBeTruthy();
  }
});
it("distinguishes unavailable results from no pending evidence and drops stale details", async () => {
  rpc
    .mockResolvedValueOnce({
      data: [{ ...rows[0], state: "waiting" }, rows[1]],
    })
    .mockResolvedValue({ error: { code: "42501" } });
  render(<ReportingHome userId="u" enrolments={enrolments} />);
  await screen.findByText(/Overdue/);
  fireEvent.focus(window);
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("unavailable"),
  );
  expect(document.body.textContent).not.toMatch(
    /Counting|Needs a response|Overdue/,
  );
  expect(document.querySelector('a[href*="#case="]')).toBeNull();
});
