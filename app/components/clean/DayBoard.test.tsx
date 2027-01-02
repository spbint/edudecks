// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { CleanCalendarItem } from "@/lib/clean/calendar/types";
import DayBoard from "./DayBoard";
const original = {
  id: "a",
  learnerId: "lulu",
  familyId: "family",
  title: "Build a bridge",
  plannedDate: "2027-01-02",
  completedAt: null,
  sourceType: "manual",
  updatedAt: "2027-01-01T07:00:00Z",
  learningArea: "Science",
} as CleanCalendarItem;
const done = {
  ...original,
  id: "b",
  learnerId: null,
  title: "Story time",
  completedAt: "2027-01-02T10:00:00Z",
};
function setup() {
  const props = {
    items: [original, done],
    date: original.plannedDate,
    learners: [{ value: "lulu", label: "Lulu" }],
    busy: new Set<string>(),
    failure: null,
    capture: (x: CleanCalendarItem) => "/capture?id=" + x.id,
    onToggle: vi.fn(),
    onMove: vi.fn(async (x: CleanCalendarItem, day: string) => ({
      ...x,
      plannedDate: day,
      updatedAt: "2027-01-02T09:00:00Z",
    })),
  };
  return {
    props,
    ...render(
      <DayBoard {...props}>
        <span>Existing day details</span>
      </DayBoard>,
    ),
  };
}
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
beforeEach(() => {
  document.elementFromPoint = () => null;
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  HTMLElement.prototype.setPointerCapture = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete (document as Partial<Document>).elementFromPoint;
});
it("preserves capture links, learner names, statuses and the detailed list", () => {
  const { props } = setup();
  expect(screen.getByRole("progressbar").getAttribute("value")).toBe("1");
  expect(screen.getByText("Lulu")).toBeTruthy();
  expect(screen.getByText("Whole family")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Capture learning for Story time" })
      .getAttribute("href"),
  ).toBe("/capture?id=b");
  press("Finish Build a bridge");
  press("Reopen Story time");
  expect(props.onToggle.mock.calls).toEqual([[original], [done]]);
  press("List");
  expect(screen.getByText("Existing day details")).toBeTruthy();
  press("Board");
  expect(screen.queryByText("Existing day details")).toBeNull();
  expect(props.onMove).not.toHaveBeenCalled();
});
it("provides a non-drag move and reverses it with the version returned by the server", async () => {
  const { props, rerender } = setup();
  press("Move Build a bridge");
  const date = screen.getByLabelText("Move to another day");
  fireEvent.change(date, { target: { value: "2027-01-08" } });
  press("Move activity");
  await screen.findByText(/moved to/);
  expect(props.onMove).toHaveBeenCalledWith(original, "2027-01-08");
  rerender(<DayBoard {...props} items={[]} />);
  press("Undo move");
  await screen.findByText("Move undone.");
  expect(props.onMove.mock.calls[1]).toEqual([
    {
      ...original,
      plannedDate: "2027-01-08",
      updatedAt: "2027-01-02T09:00:00Z",
    },
    "2027-01-02",
  ]);
});
it("keeps the original card when the server rejects a stale move", async () => {
  const { props } = setup();
  props.onMove.mockRejectedValueOnce(Error("stale"));
  press("Move Build a bridge");
  press("Move activity");
  await screen.findByRole("alert");
  expect(screen.getByText("Build a bridge")).toBeTruthy();
  expect(screen.queryByText("Undo move")).toBeNull();
});
it("supports touch drag to a date and pointer drag between columns, cancelling without a write", async () => {
  const { props } = setup();
  const handle = screen.getByRole("button", { name: "Move Build a bridge" });
  function drag(type: string) {
    const args = {
      pointerId: 1,
      isPrimary: true,
      pointerType: type,
      button: 0,
      clientX: 25,
      clientY: 10,
    };
    fireEvent.pointerDown(handle, args);
    fireEvent.pointerMove(handle, { ...args, clientY: 150 });
    return { ...args, clientY: 160 };
  }
  const mouse = drag("mouse");
  document.elementFromPoint = () =>
    screen.getByRole("region", { name: "Done" });
  fireEvent.pointerCancel(handle, mouse);
  expect(props.onToggle).not.toHaveBeenCalled();
  fireEvent.pointerUp(handle, drag("mouse"));
  expect(props.onToggle).toHaveBeenCalledWith(original);
  const touch = drag("touch");
  document.elementFromPoint = () =>
    document.querySelector('[data-activity-drop="2027-01-03"]');
  fireEvent.pointerUp(handle, touch);
  await waitFor(() =>
    expect(props.onMove).toHaveBeenCalledWith(original, "2027-01-03"),
  );
});
it("does not reschedule completed activities", () => {
  setup();
  press("Move Story time");
  expect(screen.queryByText("Move activity")).toBeNull();
  press("Cancel");
});
