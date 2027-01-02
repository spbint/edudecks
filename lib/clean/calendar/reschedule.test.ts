import { beforeEach, expect, it, vi } from "vitest";
import type { CleanCalendarItem } from "./types";
import { dateChange, movable, offsetDay, validDay } from "./reschedule";
import { movePlannedActivity } from "./client";
const db = vi.hoisted(() => ({
  from: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  is: vi.fn(),
  select: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock("@/lib/supabaseClient", () => ({ supabase: db }));
vi.mock("@/lib/clean/family/client", () => ({
  getCurrentCleanUserId: vi.fn(),
  normalizeCleanErrorMessage: vi.fn(),
}));
vi.mock("@/lib/clean/coach/coachRefresh", () => ({
  requestCoachStateRefresh: vi.fn(),
}));
const row = {
  id: "item",
  familyId: "abc",
  learnerId: "learner",
  sourceType: "manual",
  plannedDate: "2027-01-02",
  updatedAt: "2027-01-01T13:02:00Z",
  completedAt: null,
} as CleanCalendarItem;
beforeEach(() => {
  vi.clearAllMocks();
  for (const f of [db.from, db.update, db.eq, db.is, db.select])
    f.mockReturnValue(db);
});
it("excludes generated schedules, unsaved changes, linked plans and completed work", () => {
  for (const fields of [
    { sourceType: "template" },
    { sourceType: "generated" },
    { updatedAt: null },
    { sourceTemplateBlockId: "t" },
    { programId: "p" },
    { pathwayStepId: "b" },
    { completedAt: row.updatedAt },
  ])
    expect(movable({ ...row, ...fields } as CleanCalendarItem)).toBe(false);
  expect(() => dateChange(row, "2027-02-29")).toThrow();
  expect(validDay("2028-02-29")).toBe(true);
  expect(offsetDay("2026-12-31", 1)).toBe("2027-01-01");
});
it("retains local clock times over a daylight saving boundary and leaves untimed plans untimed", () => {
  const start = new Date(2027, 3, 3, 11, 30);
  const patch = dateChange(
    {
      ...row,
      plannedDate: "2027-04-03",
      startsAt: start.toISOString(),
      endsAt: new Date(+start + 3600000).toISOString(),
    },
    "2027-04-05",
  );
  expect(new Date(patch.startsAt!).getHours()).toBe(11);
  expect(new Date(patch.endsAt!).getMinutes()).toBe(30);
  expect(dateChange(row, "2027-01-03")).toEqual({ plannedDate: "2027-01-03" });
});
it("uses a single guarded update without copying, changing learner, or submitting anything", async () => {
  db.maybeSingle.mockResolvedValueOnce({
    data: {
      id: row.id,
      planned_date: "2027-01-03",
      updated_at: "2027-01-02T14:00:00Z",
    },
  });
  const saved = await movePlannedActivity("abc", row, "2027-01-03");
  expect(db.update.mock.calls).toEqual([[{ planned_date: "2027-01-03" }]]);
  expect(db.from.mock.calls).toEqual([["calendar_items"]]);
  expect(db.eq.mock.calls).toEqual([
    ["family_id", "abc"],
    ["id", row.id],
    ["updated_at", row.updatedAt],
    ["planned_date", "2027-01-02"],
    ["source_type", "manual"],
  ]);
  expect(db.is).toHaveBeenCalledWith("completed_at", null);
  expect(saved.learnerId).toBe(row.learnerId);
  expect(saved.updatedAt).not.toBe(row.updatedAt);
});
it("fails closed for a different family or a stale version", async () => {
  await expect(
    movePlannedActivity("other", row, "2027-01-03"),
  ).rejects.toThrow();
  expect(db.from).not.toHaveBeenCalled();
  db.maybeSingle.mockResolvedValueOnce({ data: null });
  await expect(movePlannedActivity("abc", row, "2027-01-03")).rejects.toThrow();
  expect(db.update).toHaveBeenCalledTimes(1);
});
