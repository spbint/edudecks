// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ family: "family-a", mobile: false, workspaces: { "family-a": { loading: false, setupLoading: false, schemaMissing: false, requiresFamilyCreation: false, profile: { id: "family-a" }, learners: [{ id: "a1", firstName: "Alice" }, { id: "a2", firstName: "Alex" }], setupStatus: { hasPortfolioItem: true } }, "family-b": { loading: false, setupLoading: false, schemaMissing: false, requiresFamilyCreation: false, profile: { id: "family-b" }, learners: [{ id: "b1", firstName: "Bailey" }], setupStatus: { hasPortfolioItem: true } } }, requests: [] as Array<{ family: string; learner: string; resolve: (value: unknown[]) => void; reject: (error: Error) => void }>, deleteResolve: null as null | (() => void), deleteReject: null as null | ((error: Error) => void) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/my-portfolio", useRouter: () => ({ replace: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/link", () => ({ default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));
vi.mock("@/app/components/AuthUserProvider", () => ({ useAuthUser: () => ({ user: { id: "fictional-parent" } }) }));
vi.mock("@/app/components/clean/CleanFamilyWorkspaceProvider", () => ({ useCleanFamilyWorkspace: () => state.workspaces[state.family as keyof typeof state.workspaces] }));
vi.mock("@/app/components/clean/design-v2/useMobileCompanion", () => ({ useMobileCompanion: () => state.mobile }));
vi.mock("@/app/components/clean/setup/CleanFirstRunSetupGate", () => ({ default: () => null }));
vi.mock("@/app/components/clean/CleanPageIntroVideo", () => ({ default: () => null }));
vi.mock("@/app/components/clean/CleanWorkflowRibbon", () => ({ default: () => null }));
vi.mock("@/app/components/clean/guidance/GuidanceToggle", () => ({ GuidancePageAction: () => null, GuidanceSetupProgress: () => null }));
vi.mock("@/app/components/clean/design-v2/CoreJourneyCue", () => ({ default: () => null, CoreJourneyHelp: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/lib/clean/portfolio/client", () => ({ listCleanPortfolioItems: vi.fn((family: string, options: { learnerId: string | null }) => new Promise((resolve, reject) => state.requests.push({ family, learner: options.learnerId || "", resolve, reject }))), createCleanPortfolioHighlight: vi.fn(), deleteCleanPortfolioHighlight: vi.fn() }));
vi.mock("@/lib/clean/evidence/client", () => ({ deleteCleanEvidenceEntry: vi.fn(() => new Promise<void>((resolve, reject) => { state.deleteResolve = resolve; state.deleteReject = reject; })), updateCleanEvidenceEntry: vi.fn() }));
vi.mock("@/lib/clean/programs/client", () => ({ listCleanPrograms: vi.fn(async () => []), listCleanProgramSegments: vi.fn(async () => []) }));
vi.mock("@/lib/clean/calendar/client", () => ({ listCleanCalendarItems: vi.fn(async () => []) }));
vi.mock("@/lib/clean/evidence/learningEvidenceEvents", () => ({ listAssessmentLearningEvidenceEventsForLearners: vi.fn(async () => []) }));
vi.mock("@/lib/clean/evidence/storageQuota", () => ({ loadFreePortfolioStorageUsage: vi.fn(async () => null) }));
vi.mock("@/lib/clean/analytics/productAnalytics", () => ({ trackCoreJourneyEvent: vi.fn(), trackProductEvent: vi.fn() }));

import CleanPortfolioWorkspace from "./CleanPortfolioWorkspace";

const record = (family: string, learner: string, title: string) => ({ evidence: { id: `${family}-${learner}`, familyId: family, learnerId: learner, participantLearnerIds: [learner], whatHappened: title, observedOn: "2026-11-01", includeInPortfolio: true, includeInReport: true, attachmentUrls: [], curriculumNodeIds: [], learningArea: "Maths", reflection: "", imageUrl: null, createdAt: "2026-11-01", updatedAt: "2026-11-01" }, highlight: null, isHighlighted: false });
const latest = () => state.requests[state.requests.length - 1];
const settle = async (items: unknown[]) => { await act(async () => { latest().resolve(items); }); };

describe("Portfolio scope isolation", () => {
  beforeEach(() => { state.family = "family-a"; state.mobile = false; state.requests = []; state.deleteResolve = null; state.deleteReject = null; });
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it.each([false, true])("shows the newest photo and original notes first (mobile %s)", async (mobile) => {
    state.mobile = mobile;
    render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    const newest = record("family-a", "a1", "The leaf journal");
    const older = record("family-a", "a2", "An earlier walk");
    await settle([
      older,
      { ...newest, isHighlighted: true, evidence: { ...newest.evidence,
        observedOn: "2026-11-08", imageUrl: "/fictional-leaves.jpg",
        reflection: "Parent note: Parent note: Measured two leaves.\nLearner reflection: The oak was wider.\nSource: calendar\nSource: calendar",
      } },
    ]);
    const cards = screen.getAllByTestId(mobile ? "mobile-portfolio-evidence-card" : "portfolio-evidence-card");
    const first = within(cards[0]);
    expect(first.getByRole("heading", { name: "The leaf journal" })).toBeTruthy();
    expect(first.getByRole("img", { name: "Evidence photo for The leaf journal" })).toBeTruthy();
    expect(first.getByText("Measured two leaves.")).toBeTruthy();
    expect(first.queryByText(/Source: calendar/)).toBeNull();
    expect(first.queryByRole("button", { name: "More actions" })).toBeNull();
    fireEvent.click(first.getByRole("button", { name: "View details" }));
    expect(first.getByText("The oak was wider.")).toBeTruthy();
    if (!mobile) {
      const totals = screen.getByLabelText("Learning story summary");
      expect(cards[0].compareDocumentPosition(totals) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("cancels mobile deletion without issuing a write and still shows the record after a reload", async () => {
    state.mobile = true;
    const item = record("family-a", "a1", "Seedling photo");
    const view = render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    await settle([item]);
    fireEvent.click(screen.getByRole("button", { name: "View details" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.deleteResolve).toBeNull();
    view.unmount();
    const count = state.requests.length;
    render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(count));
    await settle([item]);
    expect(screen.getByText("Seedling photo")).toBeTruthy();
  });

  it("ignores late results and failures, and hides dialogs and messages across family changes", async () => {
    const view = render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    expect(screen.getAllByText(/Loading recent learning/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/begin their learning story/i)).toBeNull();
    await settle([record("family-a", "a1", "Alice first observation")]);
    expect(screen.getAllByText(/Alice first observation/).length).toBeGreaterThan(0);
    state.family = "family-b";
    view.rerender(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(latest().family).toBe("family-b"));
    expect(screen.queryByText(/Alice first observation/)).toBeNull();
    const old = latest();
    state.family = "family-a";
    view.rerender(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(latest().family).toBe("family-a"));
    const current = latest();
    await act(async () => old.reject(new Error("late family-b failure")));
    expect(screen.queryByText(/late family-b failure/)).toBeNull();
    await act(async () => current.resolve([record("family-a", "a1", "Alice reloaded") ]));
    expect(screen.getAllByText(/Alice reloaded/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Loading recent learning/i)).toBeNull();
  });

  it("closes a delete dialog on learner switch and ignores an earlier delete completion", async () => {
    render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    await settle([record("family-a", "a1", "Alice observation")]);
    fireEvent.click(within(screen.getByTestId("portfolio-evidence-card")).getByRole("button", { name: "View details" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete evidence" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete evidence" }));
    await waitFor(() => expect(state.deleteResolve).not.toBeNull());
    fireEvent.change(screen.getByRole("combobox", { name: "Choose learner for learning story" }), { target: { value: "a2" } });
    await waitFor(() => expect(latest().learner).toBe("a2"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(/Alice observation/)).toBeNull();
    const current = latest();
    const count = state.requests.length;
    await act(async () => { state.deleteResolve?.(); });
    expect(state.requests).toHaveLength(count);
    expect(screen.queryByText("Evidence deleted.")).toBeNull();
    await act(async () => current.resolve([record("family-a", "a2", "Alex observation")]));
    expect(screen.getAllByText(/Alex observation/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Loading recent learning/i)).toBeNull();
  });

  it("discards a late success when switching back and shows confirmed empty only after loading", async () => {
    render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    await settle([record("family-a", "a1", "Earlier Alice")]);
    const selector = screen.getByRole("combobox", { name: "Choose learner for learning story" });
    fireEvent.change(selector, { target: { value: "a1" } });
    await waitFor(() => expect(latest().learner).toBe("a1"));
    const old = latest();
    fireEvent.change(selector, { target: { value: "a2" } });
    await waitFor(() => expect(latest().learner).toBe("a2"));
    fireEvent.change(selector, { target: { value: "a1" } });
    await waitFor(() => expect(latest().learner).toBe("a1") && latest() !== old);
    const current = latest();
    expect(screen.queryByText(/Start Alice.s learning story/)).toBeNull();
    await act(async () => old.resolve([record("family-a", "a1", "Late stale record")]));
    expect(screen.queryByText(/Late stale record/)).toBeNull();
    await act(async () => current.resolve([]));
    expect(screen.getByText(/Start Alice.s learning story/)).toBeTruthy();
    expect(screen.queryByText(/Loading recent learning/i)).toBeNull();
  });

  it("closes pathway controls on family change and presents a current load error", async () => {
    const view = render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    await settle([record("family-a", "a1", "Alice pathway evidence")]);
    fireEvent.click(within(screen.getByTestId("portfolio-evidence-card")).getByRole("button", { name: "View details" }));
    fireEvent.click(screen.getByRole("button", { name: "Link to a Pathway step" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    state.family = "family-b";
    view.rerender(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(latest().family).toBe("family-b"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(/Alice pathway evidence/)).toBeNull();
    await act(async () => latest().reject(new Error("fictional load failure")));
    expect(screen.getAllByText(/fictional load failure/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/begin their learning story/)).toBeNull();
    expect(screen.queryByText(/Loading recent learning/i)).toBeNull();
  });

  it("does not show an old action failure after changing family", async () => {
    const view = render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    await settle([record("family-a", "a1", "Alice private record")]);
    fireEvent.click(within(screen.getByTestId("portfolio-evidence-card")).getByRole("button", { name: "View details" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete evidence" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete evidence" }));
    await waitFor(() => expect(state.deleteReject).not.toBeNull());
    state.family = "family-b";
    view.rerender(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(latest().family).toBe("family-b"));
    const current = latest();
    await act(async () => state.deleteReject?.(new Error("old delete failure")));
    expect(screen.queryByText(/old delete failure/)).toBeNull();
    await act(async () => current.resolve([record("family-b", "b1", "Bailey current record")]));
    expect(screen.getAllByText(/Bailey current record/).length).toBeGreaterThan(0);
  });

  it("hides the mobile delete dialog and record immediately when the learner changes", async () => {
    state.mobile = true;
    render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    await settle([record("family-a", "a1", "Mobile Alice record")]);
    fireEvent.click(screen.getByRole("button", { name: "View details" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Choose learner for recent learning" }), { target: { value: "a2" } });
    await waitFor(() => expect(latest().learner).toBe("a2"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(/Mobile Alice record/)).toBeNull();
    await settle([record("family-a", "a2", "Mobile Alex record")]);
    expect(screen.getAllByText(/Mobile Alex record/).length).toBeGreaterThan(0);
  });

  it("clears a learner from the previous family and loads the new family", async () => {
    const view = render(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(0));
    await settle([record("family-a", "a1", "Alice record")]);
    fireEvent.change(screen.getByRole("combobox", { name: "Choose learner for learning story" }), { target: { value: "a1" } });
    await waitFor(() => expect(latest().learner).toBe("a1"));
    state.family = "family-b";
    view.rerender(<CleanPortfolioWorkspace />);
    await waitFor(() => expect(latest().family).toBe("family-b"));
    await waitFor(() => expect(latest().learner).toBe(""));
    await settle([record("family-b", "b1", "Bailey family record")]);
    expect(screen.getAllByText(/Bailey family record/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Alice record/)).toBeNull();
  });
});
