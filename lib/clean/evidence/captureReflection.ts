// These are the source suffixes written by buildUnifiedCaptureReflection.
const sourceLine = /^Source: (Learning Moment|my-capture|my-pathways|my-assessments|worksheet|calendar|portfolio|reports|manual|quick-capture|learning-chronicle)$/;
const fieldStart = /^(Parent note: |Learner reflection: |Progress level: |Source: )/;

export function readCaptureReflection(value: string | null | undefined) {
  const lines = (value ?? "").replace(/\r\n/g, "\n").split("\n");
  const learnerNotes: string[] = [];
  let progressJudgement = "";

  // Each legacy edit could wrap the previous complete record inside its parent
  // note. Peel matching outer envelopes, preserving line breaks and free text.
  while (fieldStart.test(lines[0] ?? "") && sourceLine.test(lines[lines.length - 1] ?? "")) {
    lines.pop();
    if (lines[0]?.startsWith("Progress level: ")) {
      progressJudgement ||= lines[0].slice("Progress level: ".length);
      lines.shift();
    }
    const nested = lines[0]?.startsWith("Parent note: ") &&
      fieldStart.test(lines[0].slice("Parent note: ".length));
    const lastNestedSource = nested ? lines.findLastIndex(line => sourceLine.test(line)) : -1;
    const learnerStart = lines.findIndex((line, i) => i > lastNestedSource && line.startsWith("Learner reflection: "));
    if (learnerStart >= 0) {
      const learnerNote = lines.splice(learnerStart).join("\n").slice("Learner reflection: ".length);
      learnerNotes.unshift(learnerNote);
    }
    if (lines[0]?.startsWith("Parent note: ")) {
      lines[0] = lines[0].slice("Parent note: ".length);
    }
    if (!nested) break;
  }
  return { parentNote: lines.join("\n"), learnerReflection: learnerNotes.join("\n"), progressJudgement };
}
