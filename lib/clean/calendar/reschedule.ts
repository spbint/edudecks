import type { CleanCalendarItem, CleanCalendarItemUpdate } from "./types";

// A generated occurrence can be materialised again at its original date.
// Editing series and linked programme schedules stays in the full planner.
export function movable(item: CleanCalendarItem) {
  return (
    item.sourceType === "manual" &&
    Boolean(item.updatedAt) &&
    !item.completedAt &&
    !item.sourceTemplateBlockId &&
    !item.generationRunId &&
    !item.programId &&
    !item.programSegmentId &&
    !item.sourceProgramSegmentId &&
    !item.pathwayStepId
  );
}
export function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const d = new Date(day + "T12:00:00Z");
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === day;
}
export function offsetDay(day: string, offset: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
function wallTime(value: string, delta: number) {
  const from = new Date(value);
  if (!Number.isFinite(+from)) throw Error("Invalid activity time");
  const to = new Date(from);
  to.setDate(from.getDate() + delta);
  if (
    to.getHours() !== from.getHours() ||
    to.getMinutes() !== from.getMinutes()
  )
    throw Error("Local time unavailable");
  return to.toISOString();
}
export function dateChange(
  item: CleanCalendarItem,
  target: string,
): CleanCalendarItemUpdate {
  if (
    !movable(item) ||
    !validDay(target) ||
    !validDay(item.plannedDate) ||
    target === item.plannedDate
  )
    throw Error("This activity cannot move to that date");
  const delta = (Date.parse(target) - Date.parse(item.plannedDate)) / 86400000;
  const patch: CleanCalendarItemUpdate = { plannedDate: target };
  if (item.startsAt) patch.startsAt = wallTime(item.startsAt, delta);
  if (item.endsAt) patch.endsAt = wallTime(item.endsAt, delta);
  if (
    patch.startsAt &&
    patch.endsAt &&
    Date.parse(patch.endsAt) - Date.parse(patch.startsAt) !==
      Date.parse(item.endsAt!) - Date.parse(item.startsAt!)
  )
    throw Error("Duration would change");
  return patch;
}
