"use client";

import {
  useId,
  useRef,
  useState,
  useEffect,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { CleanCalendarItem as Activity } from "@/lib/clean/calendar/types";
import { movable, offsetDay, validDay } from "@/lib/clean/calendar/reschedule";
import s from "./DayBoard.module.css";

type Props = {
  date: string;
  items: Activity[];
  learners: { value: string; label: string }[];
  onMove: (item: Activity, day: string) => Promise<Activity>;
  onToggle: (item: Activity) => void;
  busy: ReadonlySet<string>;
  failure: { itemId: string; message: string } | null;
  capture: (item: Activity) => string;
  children?: ReactNode;
};
type Drag = {
  item: Activity;
  pointer: number;
  x: number;
  y: number;
  over: string;
};
const dateLabel = (day: string) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const symbols = {
  book: "M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14",
  maths: "M3 7h7M6.5 3.5v7M14 7h7M4 15l5 5m-5 0 5-5m6 1h6m-6 4h6",
  science: "M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10",
  art: "M4 16 16 4a3 3 0 1 1 4 4L8 20l-5 1zM13 7l4 4",
  sport: "M3 12h4l3-8 4 16 3-8h4",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  check: "m4 12 5 5 11-11",
  back: "M9 5 3 11l6 6M4 11h10q7 0 7 8",
  grip: "M9 5v.1M15 5v.1M9 12v.1M15 12v.1M9 19v.1M15 19v.1",
};
function Icon({ name }: { name: keyof typeof symbols }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "grip" ? 3.6 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={symbols[name]} />
    </svg>
  );
}
function subject(area: string) {
  if (/math|number|numeracy/i.test(area)) return "maths";
  if (/science|nature|biology/i.test(area)) return "science";
  if (/art|writ|design/i.test(area)) return "art";
  if (/sport|physical|health/i.test(area)) return "sport";
  return "book";
}
function slot(item: Activity) {
  if (!item.startsAt) return "Any time";
  const d = new Date(item.startsAt);
  return Number.isFinite(+d)
    ? d.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" })
    : "Any time";
}

export default function DayBoard({
  date,
  items,
  learners,
  onMove,
  onToggle,
  busy,
  failure,
  capture,
  children,
}: Props) {
  const [list, setList] = useState(false);
  const [picker, choose] = useState<Activity | null>(null);
  const [target, setTarget] = useState("");
  const [moving, setMoving] = useState(false);
  const [moved, remember] = useState<Activity | null>(null);
  const [message, say] = useState("");
  const [error, warn] = useState("");
  const [drag, draw] = useState<Drag | null>(null);
  const pending = useRef(false);
  const latestPicker =
    picker &&
    items.find(
      (row) =>
        row.id === picker.id &&
        row.updatedAt === picker.updatedAt &&
        row.completedAt === picker.completedAt,
    );
  const dialog = useRef<HTMLDialogElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const active = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const title = useId();
  const remaining = items.filter((item) => !item.completedAt);
  const done = items.filter((item) => item.completedAt);
  const locked = moving || busy.size > 0;
  const next = offsetDay(date, 1);
  const dates = [next, offsetDay(date, 2), offsetDay(date, 7)];
  const lanes = [
    { label: "To do", rows: remaining, action: "undo" },
    { label: "Done", rows: done, action: "done" },
  ];

  useEffect(() => {
    if (picker && !dialog.current?.open) dialog.current?.showModal();
  }, [picker]);
  useEffect(() => {
    const cancel = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        active.current = null;
        draw(null);
      }
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, []);

  async function move(item: Activity, day: string, undo = false) {
    if (
      locked ||
      pending.current ||
      !movable(item) ||
      !validDay(day) ||
      day === item.plannedDate
    )
      return;
    pending.current = true;
    setMoving(true);
    warn("");
    say("");
    try {
      const saved = await onMove(item, day);
      remember(undo ? null : saved);
      say(
        undo
          ? "Move undone."
          : item.title + " moved to " + dateLabel(day) + ".",
      );
    } catch {
      warn(
        "Could not confirm the move. Refresh the plan and check the activity before trying again.",
      );
    } finally {
      pending.current = false;
      setMoving(false);
    }
  }
  function toggle(item: Activity) {
    if (locked || pending.current) return;
    warn("");
    say("");
    onToggle(item);
  }
  function dropAt(x: number, y: number) {
    const el = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>("[data-activity-drop]");
    return el && (tray.current?.contains(el) || board.current?.contains(el))
      ? el.dataset.activityDrop || ""
      : "";
  }
  function start(e: PointerEvent<HTMLButtonElement>, item: Activity) {
    if (locked || e.button !== 0 || !e.isPrimary) return;
    suppressClick.current = false;
    active.current = {
      item,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      over: "",
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function track(e: PointerEvent<HTMLButtonElement>) {
    const a = active.current;
    if (!a || e.pointerId !== a.pointer) return;
    if (
      !suppressClick.current &&
      Math.hypot(e.clientX - a.x, e.clientY - a.y) < 7
    )
      return;
    suppressClick.current = true;
    draw({
      ...a,
      x: e.clientX,
      y: e.clientY,
      over: dropAt(e.clientX, e.clientY),
    });
  }
  function end(e: PointerEvent<HTMLButtonElement>, cancel = false) {
    const a = active.current;
    if (!a || e.pointerId !== a.pointer) return;
    active.current = null;
    draw(null);
    if (cancel || !suppressClick.current || locked) return;
    const current = items.find((x) => x.id === a.item.id);
    if (
      !current ||
      current.updatedAt !== a.item.updatedAt ||
      current.completedAt !== a.item.completedAt
    )
      return;
    const dest = dropAt(e.clientX, e.clientY);
    if (dest === (current.completedAt ? "undo" : "done")) toggle(current);
    else if (dates.includes(dest)) void move(current, dest);
  }
  const label = (item: Activity) =>
    learners.find((l) => l.value === item.learnerId)?.label ||
    (item.learnerId ? "Learner" : "Whole family");
  const tone = (item: Activity) =>
    item.learnerId
      ? Math.max(
          0,
          learners.findIndex((l) => l.value === item.learnerId),
        ) % 5
      : 5;
  if (!items.length && !moved && !message && !error && !moving) return null;
  return (
    <div className={s.shell} data-ml-ui="planner">
      {!!items.length && (
        <div className={s.header}>
          <div className={s.summary}>
            <strong>
              {done.length} of {items.length} done
            </strong>
            <progress
              aria-label="Activities completed"
              max={items.length}
              value={done.length}
            />
          </div>
          {children && (
            <div className={s.tabs} role="group" aria-label="Plan view">
              <button
                type="button"
                aria-pressed={!list}
                disabled={locked}
                onClick={() => setList(false)}
              >
                Board
              </button>
              <button
                type="button"
                aria-pressed={list}
                disabled={locked}
                onClick={() => setList(true)}
              >
                List
              </button>
            </div>
          )}
        </div>
      )}
      <div role="status" className={s.notice}>
        {moving ? "Saving move…" : message}
        {moved && !moving && (
          <button
            type="button"
            disabled={locked}
            onClick={() => void move(moved, date, true)}
          >
            Undo move
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      {list
        ? children
        : !!items.length && (
            <>
              <div ref={board} className={s.lanes}>
                {lanes.map(({ label: heading, rows, action }) => (
                  <section
                    key={action}
                    className={s.lane}
                    data-lane={action}
                    data-activity-drop={action}
                    data-over={
                      drag?.over === action &&
                      action === (drag.item.completedAt ? "undo" : "done")
                    }
                    aria-label={heading}
                  >
                    <h3>
                      <span />
                      {heading} <b>{rows.length}</b>
                    </h3>
                    {!rows.length && (
                      <p className={s.empty}>
                        {action === "done"
                          ? "Finished activities will appear here."
                          : "Everything is done for this day."}
                      </p>
                    )}
                    {rows.map((item) => (
                      <article
                        tabIndex={-1}
                        key={item.id}
                        id={"day-plan-" + item.id}
                        className={s.tile}
                        data-tone={tone(item)}
                        data-moving={drag?.item.id === item.id}
                      >
                        <div className={s.top}>
                          <span className={s.name}>
                            <b>{label(item).slice(0, 1).toUpperCase()}</b>
                            {label(item)}
                          </span>
                          <button
                            type="button"
                            className={s.grip}
                            aria-label={"Move " + item.title}
                            title="Drag or tap to move"
                            disabled={locked}
                            onPointerDown={(e) => start(e, item)}
                            onPointerMove={track}
                            onPointerUp={(e) => end(e)}
                            onLostPointerCapture={(e) => end(e, true)}
                            onPointerCancel={(e) => end(e, true)}
                            onClick={(e) => {
                              if (e.detail && suppressClick.current) {
                                suppressClick.current = false;
                                return;
                              }
                              setTarget(next);
                              choose(item);
                            }}
                          >
                            <Icon name="grip" />
                            Move
                          </button>
                        </div>
                        <h4>{item.title}</h4>
                        <div className={s.meta}>
                          <span>
                            <Icon name={subject(item.learningArea || "")} />
                            {item.learningArea || "Activity"}
                          </span>
                          <span>
                            <Icon name="clock" />
                            {slot(item)}
                          </span>
                        </div>
                        <div className={s.actions}>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => toggle(item)}
                            aria-label={
                              (item.completedAt ? "Reopen " : "Finish ") +
                              item.title
                            }
                          >
                            <Icon name={item.completedAt ? "back" : "check"} />
                            {busy.has(item.id)
                              ? "Saving…"
                              : item.completedAt
                                ? "Reopen"
                                : "Done"}
                          </button>
                          <a
                            href={capture(item)}
                            aria-label={"Capture learning for " + item.title}
                          >
                            <Icon name="camera" />
                            Capture
                          </a>
                        </div>
                        {failure?.itemId === item.id && (
                          <p className={s.error} role="alert">
                            {failure.message}
                          </p>
                        )}
                      </article>
                    ))}
                  </section>
                ))}
              </div>
              <p className={s.hint}>
                Drag the dotted handle or tap Move. Marking an activity done
                keeps it in your family plan.
              </p>
            </>
          )}
      {picker && (
        <dialog
          ref={dialog}
          aria-labelledby={title}
          className={s.picker}
          onClose={() => choose(null)}
        >
          <h3 id={title}>{picker.title}</h3>
          <p>
            {label(picker)} · {dateLabel(date)}
          </p>
          <button
            type="button"
            disabled={locked || !latestPicker}
            onClick={() => {
              dialog.current?.close();
              toggle(picker);
            }}
          >
            {picker.completedAt ? "Return to To do" : "Mark as done"}
          </button>
          {!latestPicker ? (
            <p role="alert">This activity has changed. Close and reopen it.</p>
          ) : movable(picker) ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                dialog.current?.close();
                void move(picker, target);
              }}
            >
              <label>
                Move to another day
                <input
                  type="date"
                  required
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
              </label>
              <button
                type="submit"
                disabled={locked || !validDay(target) || target === date}
              >
                Move activity
              </button>
            </form>
          ) : (
            <p>
              {picker.completedAt
                ? "Reopen to change the plan."
                : "Use the full planner to adjust a linked schedule."}
            </p>
          )}
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </dialog>
      )}
      {drag &&
        createPortal(
          <div ref={tray} className={s.tray} data-ml-ui="planner" aria-hidden="true">
            <div className={s.ghost} style={{ left: drag.x, top: drag.y }}>
              {drag.item.title}
            </div>
            <div className={s.targets}>
              {[
                drag.item.completedAt ? "undo" : "done",
                ...(movable(drag.item) ? dates : []),
              ].map((dest) => (
                <div
                  key={dest}
                  data-activity-drop={dest}
                  data-over={drag.over === dest}
                >
                  {dest === "undo"
                    ? "To do"
                    : dest === "done"
                      ? "Done"
                      : dateLabel(dest)}
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
