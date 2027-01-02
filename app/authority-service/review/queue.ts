export const states = {
  new: "No request yet", invite: "Invited", waiting: "Awaiting evidence",
  ready: "Ready to review", asked: "Follow-up sent", done: "Reviewed", closed: "Closed"
};
export type State = keyof typeof states;
export const familyStates: Record<State, string> = {
  ...states, waiting: "Evidence requested", asked: "Reply needed", ready: "Submitted"
};
export type Case = {
  id: string; role: "officer" | "guardian"; learner: string; authority: string;
  state: State; submitted?: boolean; reviewed?: boolean; focus?: string; due?: string;
};

export function dayKey(now: Date, days = 0) {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}

export function prepareQueue(rows: Case[], now: Date) {
  const today = dayKey(now), horizon = dayKey(now, 7);
  return rows.map(row => {
    const staff = row.role === "officer";
    const active = !["closed","invite"].includes(row.state);
    // The original due date applies only to the first submission, never to a reply.
    const deadline = row.state === "waiting" ? row.due : undefined;
    const late = !!deadline && deadline < today;
    const soon = !!deadline && !late && deadline <= horizon;
    const action = staff
      ? row.state === "ready" ? "Review response" : row.state === "new" ? "Request evidence" : ""
      : row.state === "asked" ? "Reply to officer" : row.state === "waiting" ? "Submit evidence" : "";
    const priority = late ? 0 : action ? 1 : soon ? 2 : row.state === "closed" ? 5 : row.state === "done" ? 4 : 3;
    const filters = ["all", row.state];
    if(row.submitted) filters.push("submitted");
    if(row.reviewed) filters.push("outcomes");
    if(deadline) filters.push("deadlines");
    if (["waiting","asked","ready"].includes(row.state)) filters.push("outstanding");
    if (active) filters.push("active");
    if (late) filters.push("late");
    if (soon) filters.push("soon");
    if (action) filters.push("action");
    if (["waiting","asked"].includes(row.state)) filters.push("awaiting");
    return {row, filters, action, late, soon, priority, deadline};
  }).sort((a,b)=>a.priority-b.priority || (a.deadline || "z").localeCompare(b.deadline || "z"));
}
