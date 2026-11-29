// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Form from "./TimetableSetupForm";
import { confirmLearningYearTimeZone, listCleanAcademicYears, createCleanAcademicYear } from "@/lib/clean/terms/client";
import { createCleanMasterTemplate, listCleanMasterTemplates } from "@/lib/clean/templates/client";
import type { CleanAcademicYear } from "@/lib/clean/terms/types";
import type { CleanMasterTemplate } from "@/lib/clean/templates/types";

vi.mock("@/lib/clean/terms/client", () => ({ confirmLearningYearTimeZone: vi.fn(), listCleanAcademicYears: vi.fn(), createCleanAcademicYear: vi.fn() }));
vi.mock("@/lib/clean/templates/client", () => ({ listCleanMasterTemplates: vi.fn(), createCleanMasterTemplate: vi.fn() }));
const year = { id: "y", isTimeZoneConfirmed: true, title: "2027", startsOn: "2027-02-01", endsOn: "2027-12-10", timeZone: "Australia/Hobart" } as CleanAcademicYear;
const template = { id: "t", title: "Master 27", scopeType: "family", learnerId: null, isActive: true } as CleanMasterTemplate;
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listCleanAcademicYears).mockResolvedValue([]);
  vi.mocked(listCleanMasterTemplates).mockResolvedValue([]);
  vi.mocked(createCleanAcademicYear).mockResolvedValue(year);
  vi.mocked(createCleanMasterTemplate).mockResolvedValue(template);
});
afterEach(cleanup);
function open(existing: CleanMasterTemplate | null = null) {
  const ready = vi.fn();
  render(<Form familyId="f" template={existing} year={null} learners={[{ value: "child", label: "Alex" }]} today="2026-11-29" inputStyle={{}} buttonStyle={{}} onReady={ready} />);
  for (const [label, value] of [["Timetable name", "Master 27"], ["Start date", year.startsOn], ["End date", year.endsOn], ["Time zone", year.timeZone!]]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("checkbox", { name: "I have checked the dates and time zone." }));
  return ready;
}
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save and add first block" }));
describe("first timetable setup", () => {
  it("creates one year and opens the first block for the chosen learner without requiring a term", async () => {
    const ready = open();
    fireEvent.change(screen.getByLabelText("Who is it for?"), { target: { value: "child" } });
    save();
    await waitFor(() => expect(ready).toHaveBeenCalledWith(template, year));
    expect(createCleanMasterTemplate).toHaveBeenCalledWith("f", expect.objectContaining({ scopeType: "learner", learnerId: "child" }));
    expect(createCleanAcademicYear).toHaveBeenCalledWith("f", expect.objectContaining({ startsOn: year.startsOn, endsOn: year.endsOn, timeZone: "Australia/Hobart" }));
  });
  it("resumes the family's existing Master 27 and reuses dates already saved", async () => {
    vi.mocked(listCleanMasterTemplates).mockResolvedValue([template]);
    vi.mocked(listCleanAcademicYears).mockResolvedValue([year]);
    const ready = open(template);
    save();
    await waitFor(() => expect(ready).toHaveBeenCalledWith(template, year));
    expect(createCleanMasterTemplate).not.toHaveBeenCalled();
    expect(createCleanAcademicYear).not.toHaveBeenCalled();
  });
  it("preserves input and reuses the year when the second save needs a retry", async () => {
    vi.mocked(createCleanMasterTemplate).mockRejectedValueOnce(new Error("Try again"));
    vi.mocked(listCleanAcademicYears).mockResolvedValueOnce([]).mockResolvedValue([year]);
    const ready = open();
    save();
    await screen.findByRole("alert");
    save();
    await waitFor(() => expect(ready).toHaveBeenCalledWith(template, year));
    expect(createCleanAcademicYear).toHaveBeenCalledTimes(1);
  });
  it("confirms the chosen zone on the existing year before opening its first block", async () => {
    vi.mocked(listCleanAcademicYears).mockResolvedValue([{ ...year, timeZone: null, isTimeZoneConfirmed: false }]);
    vi.mocked(confirmLearningYearTimeZone).mockResolvedValue(year);
    const ready = open();
    save();
    await waitFor(() => expect(ready).toHaveBeenCalledWith(template, year));
    expect(confirmLearningYearTimeZone).toHaveBeenCalledWith("f", year.id, "Australia/Hobart");
    expect(createCleanAcademicYear).not.toHaveBeenCalled();
  });
  it("requires fresh confirmation after the dates change", () => {
    open();
    fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2027-12-11" } });
    save();
    expect(createCleanAcademicYear).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Save and add first block" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("explains an overlapping range inline before writing", async () => {
    vi.mocked(listCleanAcademicYears).mockResolvedValue([{ ...year, startsOn: "2027-01-01" }]);
    const ready = open();
    save();
    expect((await screen.findByRole("alert")).textContent).toContain("overlap 2027");
    expect(ready).not.toHaveBeenCalled();
    expect(createCleanAcademicYear).not.toHaveBeenCalled();
    expect(createCleanMasterTemplate).not.toHaveBeenCalled();
  });
});
