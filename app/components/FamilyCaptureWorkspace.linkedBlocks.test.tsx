// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { loadWindow } = vi.hoisted(() => ({ loadWindow: vi.fn() }));
const learner = { id: "learner-1", label: "Learner", yearLabel: "Year 1" };
const workspace = { userId: "user-1", storageMode: "database", profile: { id: "family-1", family_display_name: "Family" }, learners: [learner], syncIssue: null };
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("date=2026-11-24") }));
vi.mock("@/app/components/FamilyWorkspaceProvider", () => ({ useFamilyWorkspace: () => ({ workspace, activeLearner: learner, loading: false, setActiveLearner: vi.fn() }) }));
vi.mock("@/app/components/FamilyTopNavShell", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/app/components/home/HomeOverviewComponents", () => ({ LearnerSelector: () => null }));
vi.mock("@/app/components/curriculum/CurriculumTaggingComponents", () => ({ CurriculumAttachPanel: () => null, CurriculumTagPills: () => null, InheritedCurriculumPanel: () => null }));
vi.mock("@/lib/familyPlanner", () => ({ loadFamilyCalendarWindow: loadWindow }));
vi.mock("@/lib/familyLearningConfig", () => ({ resolveEffectiveLearnerLearningConfig: () => ({ country: "au" }) }));
vi.mock("@/lib/curriculumFrameworks", () => ({ frameworkPreset: () => ({}) }));
vi.mock("@/lib/familyEvidence", () => ({}));
vi.mock("@/lib/familyWorkspace", () => ({}));

import FamilyCaptureWorkspace from "./FamilyCaptureWorkspace";

afterEach(() => { cleanup(); loadWindow.mockReset(); });

describe("Capture linked learning blocks", () => {
  it("clears the linked-plan error when a later load succeeds", async () => {
    loadWindow.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ blocks: {} });
    const { container } = render(<FamilyCaptureWorkspace />);
    expect((await screen.findByRole("alert")).textContent).toContain("Linked plan blocks are still getting ready");
    const date = container.querySelector('input[type="date"]');
    expect(date).not.toBeNull();
    fireEvent.change(date!, { target: { value: "2026-11-25" } });
    await waitFor(() => expect(loadWindow).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});
