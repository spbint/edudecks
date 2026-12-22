import {timeline, type Sample} from "./model";

export const assistance = {
  model: "Worked through it together",
  cue: "Completed with a prompt",
  solo: "Completed independently"
};
export type Assistance = keyof typeof assistance;
export function asLevel(value: string): Assistance | undefined {
  return value === "model" || value === "cue" || value === "solo" ? value : undefined;
}

// Bind the observation to its step. Relinking evidence must not transfer a support signal.
const prefix = "studio-help-v1:";
export function helpNodes(goal: string, level?: Assistance) {
  return level && asLevel(level) ? [prefix + encodeURIComponent(goal) + ":" + level] : [];
}
export function readHelp(goal: string, nodes: string[]) {
  const tags = nodes.filter(v => v.startsWith(prefix));
  const start = prefix + encodeURIComponent(goal) + ":";
  if (tags.length === 1 && tags[0].startsWith(start)) return asLevel(tags[0].slice(start.length));
}

export function progress(samples: Sample[], goal: string, today: string) {
  const days = new Map<string, Assistance | "mixed">();
  for (const row of timeline(samples, goal, "1900-01-01", today)) {
    if (!row.level || !asLevel(row.level)) continue;
    const previous = days.get(row.date);
    days.set(row.date, previous && previous !== row.level ? "mixed" : row.level);
  }
  const history = Array.from(days, ([date, level]) => ({date, level}));
  const recent = history.filter(d => Date.parse(today) - Date.parse(d.date) < 28 * 86400000);
  const [last, prior] = recent.slice(-2).reverse();
  if (!last) return {history, pace:0, title:history.length?"Refresh the evidence":"Start with a short check",
    reason:"Try one familiar example and record any help given. There are no help records in the last 28 days."};
  if (!prior || last.level === "mixed" || prior.level === "mixed")
    return {history, pace:last.level==="solo"?1:0, title:"Check again on another day",
      reason:!prior?"One recent day gives a starting point. Try a comparable task before drawing conclusions.":"Different amounts of help were recorded on the same day. Compare two similar tasks."};
  if (last.level === "solo" && prior.level === "solo")
    return {history, pace:2, title:"Try a new context",reason:"Both recent days show independent work. Check whether the strategy carries over."};
  if (last.level !== "solo" && prior.level !== "solo")
    return {history, pace:0, review:true, title:"Review the sticking point",
      reason:"Help was recorded on both recent days. Find the first step that still needs a prompt and practise just that step."};
  if (last.level === "solo")
    return {history, pace:1, title:"Check independence again",reason:"The latest example was independent after earlier help. Repeat with a similar task."};
  return {history, pace:0, title:"Compare the two tasks",reason:"Help followed independent work. Check whether the materials, language or task changed."};
}

export function activities(subject: string) {
  if (/math|numeracy/i.test(subject)) return [
    "Model one example with objects or a diagram. Pause before the first difficult step and invite the learner to show what comes next.",
    "Keep the same problem structure and change the numbers. Ask the learner to solve it and check with a drawing or objects.",
    "Use the idea in a shopping, cooking or garden problem. Ask which strategy fits and how to check the answer."
  ];
  if (/english|literacy/i.test(subject)) return [
    "Model one sentence aloud. Offer two possible phrases and invite the learner to choose one and explain why it fits.",
    "Use a fresh short text. Ask the learner to show the target skill and point out one choice they made.",
    "Change the audience. Ask the learner to adapt the message for a younger reader and explain one change."
  ];
  return [
    "Demonstrate the first part of the goal. Leave one step for the learner and offer a single cue if needed.",
    "Repeat the goal with a similar example. Allow time for the learner to choose a strategy and explain or show it.",
    "Change the setting or materials. Ask the learner to demonstrate the same skill and explain what stayed the same."
  ];
}
