// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import QuickCapture from "./CleanQuickCaptureWorkspace";

const qa = vi.hoisted(() => ({
  query: "mode=quick&learner_id=fern",
  save: vi.fn(),
  workspace: { profile: { id: "fictional" }, learners: [{ id: "fern", firstName: "Fern" }, { id: "rowan", firstName: "Rowan" }] },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/my-capture",
  useSearchParams: () => new URLSearchParams(qa.query),
}));
vi.mock("@/app/components/AuthUserProvider", () => ({ useAuthUser: () => ({ user: { id: "parent" } }) }));
vi.mock("@/app/components/clean/CleanFamilyWorkspaceProvider", () => ({ useCleanFamilyWorkspace: () => qa.workspace }));
vi.mock("@/lib/clean/evidence/unifiedCapture", () => ({ saveUnifiedLearningCapture: qa.save }));
vi.mock("@/lib/clean/evidence/storageQuota", () => ({ loadFreePortfolioStorageUsage: async () => null }));
vi.mock("@/lib/clean/analytics/productAnalytics", () => ({ trackCoreJourneyEvent: vi.fn(), trackProductEvent: vi.fn() }));

describe("Quick Capture family form", () => {
  beforeEach(() => {
    qa.query = "mode=quick&learner_id=fern";
    sessionStorage.clear();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    vi.stubGlobal("scrollTo", vi.fn());
    qa.save.mockReset().mockImplementation(async (draft) => ({
      entry: { ...draft, id: "moment", observedOn: draft.activityDate },
    }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("moves focus from missing content to the saved receipt", async () => {
    render(<QuickCapture mode="quick" />);
    const note = screen.getByRole("textbox", { name: "Add a short learning note" });
    const form = note.closest("form")!;
    fireEvent.submit(form);
    expect(document.activeElement).toBe(note);
    expect(qa.save).not.toHaveBeenCalled();
    fireEvent.change(note, { target: { value: "Observations".repeat(85) } });
    fireEvent.submit(form);
    const heading = await screen.findByRole("heading", { name: "Learning moment saved" });
    expect(document.activeElement).toBe(heading);
    expect(qa.save).toHaveBeenCalledTimes(1);
  });

  it("prefills the linked learner, allows a sibling, and saves a note once without media", async () => {
    render(<QuickCapture mode="quick" />);
    expect((screen.getByRole("checkbox", { name: "Fern" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Rowan" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Add a short learning note" }), { target: { value: "Both compared leaves." } });
    const form = screen.getByRole("button", { name: "Save learning moment" }).closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    const link = await screen.findByRole("link", { name: "View in Portfolio" });
    expect(qa.save).toHaveBeenCalledTimes(1);
    expect(qa.save.mock.calls[0][0]).toMatchObject({ learnerId: "fern", participantLearnerIds: ["fern", "rowan"], whatHappened: "Both compared leaves." });
    expect(new URL((link as HTMLAnchorElement).href).searchParams.get("latestEvidenceId")).toBe("moment");
  });

  it("preserves the selected file and caption when the picker is cancelled", () => {
    const form = render(<QuickCapture mode="quick" />);
    const picker = form.container.querySelector<HTMLInputElement>("[data-capture-file-input]")!;
    const documentFile = new File(["fictional worksheet"], "worksheet.txt", { type: "text/plain" });
    fireEvent.change(picker, { target: { files: [documentFile] } });
    const note = screen.getByRole("textbox", { name: "Add a short learning note" }) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "We compared our answers." } });
    fireEvent.change(picker, { target: { files: [] } });
    expect(screen.getByText("File attached: worksheet.txt")).toBeTruthy();
    expect(note.value).toBe("We compared our answers.");
  });

  it("keeps a learner's draft through reload without showing it under another entry point", async () => {
    const form = render(<QuickCapture mode="quick" />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Rowan" }));
    const note = () => screen.getByRole("textbox", { name: "Add a short learning note" }) as HTMLTextAreaElement;
    fireEvent.change(note(), { target: { value: "Leaf draft" } });
    await waitFor(() => expect(sessionStorage.getItem("mylearna:quick-capture-session:parent:fictional:standalone:learner:fern")).toContain("Leaf draft"));
    qa.query = "mode=quick&learner_id=rowan";
    form.rerender(<QuickCapture mode="quick" />);
    expect(note().value).toBe("");
    qa.query = "mode=quick&learner_id=fern";
    form.rerender(<QuickCapture mode="quick" />);
    expect(note().value).toBe("Leaf draft");
    expect((screen.getByRole("checkbox", { name: "Rowan" }) as HTMLInputElement).checked).toBe(true);
  });
});
