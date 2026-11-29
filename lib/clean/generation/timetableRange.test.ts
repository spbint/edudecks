import { describe, expect, it, vi } from "vitest";
import * as calendar from "../calendar/client";
import * as templates from "../templates/client";
import * as terms from "../terms/client";
import * as evidence from "../evidence/client";
import * as generation from "./client";
import { materializeMasterWeekRange } from "./materialize";
import type { CleanCalendarItem } from "../calendar/types";
import type { CleanGenerationRun } from "./types";

describe("school-year timetable", () => {
  it("schedules teaching dates across weeks and preserves a moved session after saving again", async () => {
    const year = { id: "year", startsOn: "2027-02-03", endsOn: "2027-02-17" };
    const stored: CleanCalendarItem[] = [];
    const runs: CleanGenerationRun[] = [];
    vi.spyOn(templates, "listCleanMasterTemplates").mockResolvedValue([{ id: "template" }] as Awaited<ReturnType<typeof templates.listCleanMasterTemplates>>);
    vi.spyOn(templates, "listCleanTemplateBlocks").mockResolvedValue([1, 3].map(weekday => ({
      id: String(weekday), weekday, title: "Maths", startsAt: "09:00", endsAt: "10:00",
    })) as Awaited<ReturnType<typeof templates.listCleanTemplateBlocks>>);
    vi.spyOn(terms, "listCleanAcademicYears").mockResolvedValue([year] as Awaited<ReturnType<typeof terms.listCleanAcademicYears>>);
    vi.spyOn(terms, "listCleanLearningPeriods").mockResolvedValue([]);
    vi.spyOn(terms, "listCleanBlackoutDays").mockResolvedValue([{ startsOn: "2027-02-08", endsOn: "2027-02-08", isLearningBlocked: true, title: "Holiday" }] as Awaited<ReturnType<typeof terms.listCleanBlackoutDays>>);
    vi.spyOn(evidence, "listCleanEvidenceEntries").mockResolvedValue([]);
    vi.spyOn(generation, "listCleanGenerationRuns").mockImplementation(async (_, options) => runs.filter(r => r.weekStartsOn === options?.weekStartsOn));
    vi.spyOn(calendar, "listCleanCalendarItems").mockImplementation(async (_, options) => stored.filter(row => row.plannedDate >= options!.fromDate! && row.plannedDate <= options!.toDate!));
    const remove = vi.spyOn(calendar, "deleteCleanCalendarItem").mockResolvedValue(undefined);
    const update = vi.spyOn(calendar, "updateCleanCalendarItem").mockImplementation(async () => { throw Error("Unexpected change to dated session"); });
    vi.spyOn(generation, "applyCleanGeneratedWeek").mockImplementation(async (_, input) => {
      const createdItems: CleanCalendarItem[] = input.previewSuggestions.map((s, index) => ({
        ...s, id: input.weekStartsOn + index, description: s.notes, sourceType: "generated",
        familyId: "family", generationRunId: input.weekStartsOn, isHighlighted: false,
        marketplaceResourceId: null, completedAt: null, createdByUserId: "parent", createdAt: null, updatedAt: null,
      }));
      stored.push(...createdItems);
      const generationRun = { ...input, status: "applied", previewPayload: input.previewSuggestions } as unknown as CleanGenerationRun;
      runs.push(generationRun);
      return { generationRun, createdItems, skippedItems: [] };
    });
    try {
      const range = { familyId: "family", templateId: "template", academicYearId: "year", startsOn: year.startsOn, endsOn: year.endsOn, today: "2026-11-29" };
      await materializeMasterWeekRange(range);
      expect(stored.map(row => row.plannedDate)).toEqual(["2027-02-03", "2027-02-10", "2027-02-15", "2027-02-17"]);
      Object.assign(stored[0], { plannedDate: "2027-02-04", sourceType: "manual", sourceTemplateBlockId: null, generationRunId: null });
      await materializeMasterWeekRange(range);
      expect(stored.map(row => row.plannedDate)).toEqual(["2027-02-04", "2027-02-10", "2027-02-15", "2027-02-17"]);
      expect(remove).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
