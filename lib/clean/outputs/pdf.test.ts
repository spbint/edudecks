import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decodePDFRawStream, type PDFArray, PDFDocument, PDFHexString, PDFRawStream } from "pdf-lib";

import {
  buildCleanReportPdfFilename,
  generateCleanReportPdfBytes,
  inferImageFormat,
  mapWithConcurrency,
  parseCleanReportReflection,
  PDF_IMAGE_PREPARATION_CONCURRENCY,
  prepareEvidenceImageAssets,
  type CleanReportPdfEvidenceItem,
  type CleanReportPdfModel,
} from "@/lib/clean/outputs/pdf";
import type { LearningEvidenceEvent } from "@/lib/clean/evidence/learningEvidenceEvents";

const report = {
  id: "report-1",
  familyId: "family-1",
  learnerId: "learner-tony",
  reportingPeriodId: "period-1",
  title: "Tony Term 3 Learning Report",
  status: "draft" as const,
  createdByUserId: "user-1",
  createdAt: "2026-07-01T00:00:00Z",
  updatedAt: "2026-07-17T00:00:00Z",
};

const reportingPeriod = {
  id: "period-1",
  familyId: "family-1",
  learnerId: "learner-tony",
  title: "Term 3 2026",
  startsOn: "2026-07-01",
  endsOn: "2026-09-30",
  createdByUserId: "user-1",
  createdAt: "2026-07-01T00:00:00Z",
  updatedAt: "2026-07-01T00:00:00Z",
};

function evidence(
  index: number,
  overrides: Partial<CleanReportPdfEvidenceItem> = {},
): CleanReportPdfEvidenceItem {
  return {
    id: `evidence-${index}`,
    title: `Mathematics completed work ${index}`,
    observedOn: `2026-07-${String(10 + index).padStart(2, "0")}`,
    learnerLabel: "Tony",
    learningArea: index === 3 ? "Arts" : "Mathematics",
    programTitle: null,
    segmentTitle: null,
    blockTitle: null,
    whatHappened:
      "Tony completed the activity, explained the strategy used, and checked the answer against the model.",
    reflection: index % 2 === 0 ? "I found the checking part easier today." : null,
    portfolioNote: "Parent note: Tony worked steadily and asked for help when needed.",
    sourceLabel: "worksheet_evidence",
    pathwayLabel: "Mathematics pathway",
    strandLabel: "Number and place value",
    stageLabel: "Upper elementary",
    stepLabel: "Use place value to solve practical problems",
    progressLevel: index === 1 ? "Consolidating" : index === 2 ? "Secure" : "Goal achieved",
    hasAttachment: overrides.hasAttachment ?? false,
    attachmentCount: overrides.attachmentCount ?? 0,
    previewImageUrl: overrides.previewImageUrl ?? null,
    previewImageStoragePath: overrides.previewImageStoragePath ?? null,
    previewImageAlt: "Completed work photo",
    ...overrides,
  };
}

function pathwayCheck(overrides: Partial<LearningEvidenceEvent> = {}): LearningEvidenceEvent {
  return {
    id: "check-1",
    learnerId: "learner-tony",
    familyId: "family-1",
    userId: "user-1",
    sourceType: "pathway_assessment",
    sourceId: "attempt-1",
    subject: "Mathematics",
    strand: "Number and place value",
    stage: "Upper elementary",
    pathwayId: "maths",
    stepId: "step-1",
    stepNumber: "1",
    stepTitle: "Use place value to solve practical problems",
    curriculumCodes: [],
    title: "Use place value check",
    summary: "Tony selected efficient strategies and checked most answers accurately.",
    evidenceDate: "2026-07-15T00:00:00Z",
    score: 0.8,
    questionCount: 5,
    attemptedCount: 5,
    correctCount: 4,
    incorrectCount: 1,
    notSureCount: 0,
    supportRecommendedCount: 0,
    parentJudgement: "Secure",
    reportEligible: true,
    portfolioEligible: true,
    outputEligible: true,
    route: null,
    metadata: {},
    ...overrides,
  };
}

function model(
  evidenceItems: CleanReportPdfEvidenceItem[],
  assessmentEvidenceItems: LearningEvidenceEvent[] = [],
): CleanReportPdfModel {
  return {
    report,
    learnerLabel: "Tony",
    reportingPeriod,
    sections: [],
    evidenceItems,
    assessmentEvidenceItems,
    preparedOnLabel: "17 Jul 2026",
    statusLabel: "Draft",
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });
  return { promise, resolve, reject };
}

async function pageCountFor(input: CleanReportPdfModel) {
  const bytes = await generateCleanReportPdfBytes(input);
  const pdf = await PDFDocument.load(bytes);
  return pdf.getPageCount();
}

describe("clean learning report PDF", () => {
  it("prepares image tasks with bounded concurrency while preserving input order", async () => {
    const gates = Array.from({ length: 5 }, () => deferred<string>());
    const started: number[] = [];
    let active = 0;
    let maxActive = 0;
    const pending = mapWithConcurrency(gates, PDF_IMAGE_PREPARATION_CONCURRENCY, async (gate, index) => {
      started.push(index);
      active += 1;
      maxActive = Math.max(maxActive, active);
      const value = await gate.promise;
      active -= 1;
      return value;
    });

    await Promise.resolve();
    expect(started).toEqual([0, 1, 2, 3]);
    expect(maxActive).toBe(4);

    gates[2]!.resolve("third");
    for (let tick = 0; tick < 4 && started.length < 5; tick += 1) {
      await Promise.resolve();
    }
    expect(started).toEqual([0, 1, 2, 3, 4]);

    gates[4]!.resolve("fifth");
    gates[1]!.resolve("second");
    gates[0]!.resolve("first");
    gates[3]!.resolve("fourth");
    await expect(pending).resolves.toEqual(["first", "second", "third", "fourth", "fifth"]);
  });

  it("deduplicates prepared sources and isolates individual image failures", async () => {
    const shared = evidence(1, { previewImageStoragePath: "family/f/evidence/shared.webp" });
    const failed = evidence(2, { previewImageStoragePath: "family/f/evidence/failed.webp" });
    const calls: string[] = [];
    const assets = await prepareEvidenceImageAssets([shared, failed, { ...shared, id: "evidence-3" }], async (item) => {
      calls.push(item.id);
      if (item.id === "evidence-2") throw new Error("broken image");
      return {
        format: "jpg",
        bytes: new Uint8Array([1, 2, 3]).buffer,
        convertedFromWebp: true,
      };
    });

    expect(calls).toEqual(["evidence-1", "evidence-2"]);
    expect(assets.get("storage:family/f/evidence/shared.webp")?.format).toBe("jpg");
    expect(assets.get("storage:family/f/evidence/failed.webp")).toBeNull();
  });

  it("keeps JPEG, PNG, and WebP preparation format handling distinct", () => {
    expect(inferImageFormat("https://example.test/photo.jpg", "image/jpeg")).toBe("jpg");
    expect(inferImageFormat("https://example.test/photo.png", "image/png")).toBe("png");
    expect(inferImageFormat("https://example.test/photo.webp", "image/webp")).toBe("webp");
    expect(inferImageFormat("https://example.test/photo.bmp", "image/bmp")).toBeNull();
  });

  it("sanitizes structured reflection metadata for published reports", () => {
    expect(parseCleanReportReflection("Parent note: Parent note: Testing Source: calendar")).toEqual({ parent: "Testing", learner: null, generic: null });
    expect(parseCleanReportReflection("Parent note: test Learner reflection: test Source: calendar")).toEqual({ parent: "test", learner: "test", generic: null });
    expect(parseCleanReportReflection("Learner reflection: I know that Jupiter is the largest planet Source: calendar")).toEqual({ parent: null, learner: "I know that Jupiter is the largest planet", generic: null });
    expect(parseCleanReportReflection("The source was a primary document.")).toEqual({ parent: null, learner: null, generic: "The source was a primary document." });
  });
  it("preserves multiline reflections and sentences with ordinary reference links", () => {
    expect(parseCleanReportReflection("Parent note: Measured again.\nReference https://example.test/chart.pdf\nLearner reflection: My first line\nMy second line")).toEqual({
      parent: "Measured again.\nReference https://example.test/chart.pdf", learner: "My first line\nMy second line", generic: null,
    });
  });

  it("rejects stale evidence from another family or learner before preparing their images", async () => {
    await expect(generateCleanReportPdfBytes(model([evidence(1, { familyId: "other" })]))).rejects.toThrow("selection changed");
    await expect(generateCleanReportPdfBytes(model([evidence(1, { learnerIds: ["other"] })]))).rejects.toThrow("selection changed");
  });

  it("keeps zero-data reports concise", async () => {
    await expect(pageCountFor(model([]))).resolves.toBeLessThanOrEqual(2);
  });

  it("reports non-PII generation timing after ordered PDF assembly", async () => {
    let metrics: Record<string, number> | null = null;
    await generateCleanReportPdfBytes(model([evidence(1)]), {
      onTiming: (nextMetrics) => {
        metrics = nextMetrics;
      },
    });

    expect(metrics).toMatchObject({
      evidenceCount: 1,
      imageCount: 0,
      preparedImageCount: 0,
      failedImageCount: 0,
      webpConversionCount: 0,
    });
    expect(metrics?.durationMs).toBeGreaterThanOrEqual(0);
    expect(metrics?.imagePreparationMs).toBeGreaterThanOrEqual(0);
    expect(metrics?.pdfAssemblyMs).toBeGreaterThanOrEqual(0);
  });

  it("keeps one-record reports concise and useful", async () => {
    const count = await pageCountFor(model([evidence(1)]));
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(3);
  });

  it("keeps a Tony-style three-record report within the target range", async () => {
    const count = await pageCountFor(
      model([evidence(1), evidence(2), evidence(3)], [pathwayCheck()]),
    );
    expect(count).toBeGreaterThanOrEqual(2);
    expect(count).toBeLessThanOrEqual(4);
  });

  it("adds the optional family voices after the evidence and keeps the original pagination when empty", async () => {
    const { reflectionKeys } = await import("@/lib/clean/reports/reflections");
    const input = model([evidence(1)]);
    const base = await pageCountFor(input);
    const saved = {
      id: "reflection-1", reportId: report.id, familyId: report.familyId, learnerId: report.learnerId,
      sectionKey: reflectionKeys.learner, heading: "Learner reflection", content: "I measured the stem myself.",
      sortOrder: 1, createdByUserId: report.createdByUserId, createdAt: report.createdAt, updatedAt: report.updatedAt,
    };
    expect(await pageCountFor({...input,sections:[{...saved,content:" "}]})).toBe(base);
    const pdf = await PDFDocument.load(await generateCleanReportPdfBytes({...input,sections:[
      saved,{...saved,id:"reflection-2",sectionKey:reflectionKeys.parent,content:"We compared the two measurements."},
    ]}));
    expect(pdf.getPageCount()).toBe(base+1);
    const strings = (page: ReturnType<typeof pdf.getPages>[number]) => {
      const streams = page.node.Contents() as PDFArray;
      return streams.asArray().map(ref => Buffer.from(decodePDFRawStream(pdf.context.lookup(ref,PDFRawStream)).decode()).toString("latin1"))
        .join("").match(/<[0-9A-F]+>(?= Tj)/gi)?.map(hex => PDFHexString.of(hex.slice(1,-1)).decodeText()).join(" ") ?? "";
    };
    expect(strings(pdf.getPage(0))).toContain("INSIDE THIS RECORD");
    expect(strings(pdf.getPage(1))).toContain("The selected records");
    expect(strings(pdf.getPage(base))).toMatch(/I measured the stem myself.*We compared the two measurements/);
  });

  it("uses safe parent-facing filenames for formal learning reports", () => {
    expect(buildCleanReportPdfFilename("Tony", "Term 3 / 2026")).toBe(
      "MyLearna-Learning-Report-Tony-Term-3-2026.pdf",
    );
  });

  it("keeps raw metadata and old appendix language out of the generator", () => {
    const source = readFileSync(join(process.cwd(), "lib/clean/outputs/pdf.ts"), "utf8");
    expect(source).not.toContain("Evidence appendix");
    expect(source).not.toContain("Evidence context");
    expect(source).not.toContain("Source:");
    expect(source).not.toContain("Assessment evidence");
    expect(source).toContain("The selected records");
    expect(source).toContain("Evidence index");
  });
});
