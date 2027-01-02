// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FamilyJournal from "./FamilyJournal";

const api = vi.hoisted(() => ({ moments: vi.fn(), list: vi.fn(), add: vi.fn() }));
vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));
vi.mock("next/navigation", () => ({ usePathname: () => "/my-day" }));
vi.mock("@/lib/clean/evidence/client", () => ({ listFamilyJournalMoments: api.moments }));
vi.mock("@/lib/clean/portfolio/journalFollowups", () => ({ listJournalFollowups: api.list, addJournalFollowup: api.add }));
const learners = new Map([["mae", "Mae"], ["alex", "Alex"]]);
function moment(id: string, title: string, learnerId = "mae", count = 0) {
  return { evidence: { id, learnerId, title, whatHappened: title, attachmentUrls: [], observedOn: "2026-11-23", reflection: null }, followupCount: count };
}
beforeEach(() => { vi.resetAllMocks(); api.list.mockResolvedValue([]); });
afterEach(cleanup);

describe("family journal journey", () => {
  it("reserves a My Day card while waiting for the journal, including a failed read and retry", async () => {
    api.moments.mockRejectedValueOnce(Error("offline")).mockResolvedValueOnce([moment("one", "Looking at leaves")]);
    render(<FamilyJournal familyId="family" learnerId="" learners={learners} />);
    expect(screen.getByRole("status").textContent).toMatch(/Loading your journal/);
    expect(await screen.findByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Looking at leaves")).toBeTruthy();
  });
  it("shows the first-moment hint after a successful empty read", async () => {
    api.moments.mockResolvedValue([]);
    render(<FamilyJournal familyId="family" learnerId="" learners={learners} />);
    expect(await screen.findByText("Your first moment will appear here.")).toBeTruthy();
  });
  it("drops outstanding responses when switching families and links the exact moment and voice history", async () => {
    let finish!: (rows: unknown[]) => void;
    api.moments.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    api.moments.mockResolvedValue([moment("fern", "Two ferns", "mae", 2), moment("leaf", "One leaf")]);
    const view = render(<FamilyJournal familyId="first" learnerId="alex" learners={learners} />);
    view.rerender(<FamilyJournal familyId="second" learnerId="mae" learners={learners} />);
    const follow = await screen.findByRole("link", { name: "2 follow-ups" });
    expect(follow.getAttribute("href")).toBe("/my-portfolio?moment=fern&section=followups&learner_id=mae");
    finish([moment("old", "Old family", "alex")]);
    fireEvent.click(screen.getByRole("button", { name: "Show another moment" }));
    expect(await screen.findByText("One leaf")).toBeTruthy();
    expect(screen.queryByText("Old family")).toBeNull();
  });
  it("appends a learner quote, preserves the original, and retrieves it after remount", async () => {
    api.moments.mockResolvedValue([moment("fern", "Two ferns")]);
    api.add.mockImplementation(async (_id, note) => { api.list.mockResolvedValue([note]); });
    const ui = <FamilyJournal familyId="family" learnerId="mae" learners={learners} momentId="fern" />;
    const view = render(ui);
    fireEvent.click(await screen.findByRole("button", { name: "Add a follow-up" }));
    fireEvent.change(screen.getByLabelText("Whose words are these?"), { target: { value: "learner" } });
    fireEvent.change(screen.getByLabelText("What did you notice this time?"), { target: { value: "This fern has divided leaves." } });
    fireEvent.click(screen.getByRole("button", { name: "Save follow-up" }));
    expect(await screen.findByText("Follow-up saved.")).toBeTruthy();
    expect(api.add).toHaveBeenCalledWith("fern", expect.objectContaining({ voice: "learner", note: "This fern has divided leaves." }));
    view.unmount();
    render(ui);
    expect(await screen.findByText("This fern has divided leaves.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Two ferns" })).toBeTruthy();
  });
});
