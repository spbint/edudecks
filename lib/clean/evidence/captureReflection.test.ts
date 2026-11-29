import { describe, expect, it } from "vitest";
import { readCaptureReflection } from "./captureReflection";
import { buildUnifiedCaptureEvidenceInput } from "./unifiedCapture";

const draft = { familyId: "family-fixture", learnerId: "learner-fixture", activityDate: "2026-11-01",
  whatHappened: "Compared leaves", includeInPortfolio: true, includeInReport: false, sourceType: "calendar" as const };

describe("Capture reflection edit and display", () => {
  it("recovers nested old notes and preserves both writers on repeated edits", () => {
    const parentNote = "Compared two leaves.\nSource: a book from our library\nhttps://example.org/leaf";
    const learnerReflection = "My first idea\nMy second idea";
    const original = buildUnifiedCaptureEvidenceInput({ ...draft, parentNote, learnerReflection, progressJudgement: "Developing" });
    const legacy = buildUnifiedCaptureEvidenceInput({ ...draft, parentNote: original.reflection });
    const nested = buildUnifiedCaptureEvidenceInput({ ...draft, parentNote: legacy.reflection });
    const fields = readCaptureReflection(nested.reflection);
    expect(fields).toEqual({ parentNote, learnerReflection, progressJudgement: "Working towards" });
    expect(buildUnifiedCaptureEvidenceInput({ ...draft, ...fields }).reflection).toBe(original.reflection);
  });
  it("keeps unstructured text, authored labels, blank lines and links verbatim", () => {
    const note = "Parent note: we chose a source today.\n\nSource: calendar of local events";
    expect(readCaptureReflection(note).parentNote).toBe(note);
    expect(readCaptureReflection(buildUnifiedCaptureEvidenceInput({ ...draft, parentNote: note }).reflection).parentNote).toBe(note);
    expect(readCaptureReflection(null).parentNote).toBe("");
    expect(readCaptureReflection("Source: calendar").parentNote).toBe("");
  });
});
