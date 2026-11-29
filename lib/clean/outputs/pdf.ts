import { evidenceTextForSharing } from "@/lib/clean/evidence/reportText";
import { PDFDocument, type PDFImage } from "pdf-lib";
import { LearningRecordPages, learningRecordBrand, type Note } from "./learningRecordPages";
import { sectionsForReport, openingReflections, isReportReflection } from "@/lib/clean/reports/reflections";
import type {
  CleanReport,
  CleanReportSection,
  CleanReportingPeriod,
} from "@/lib/clean/reports/types";
import type { LearningEvidenceEvent } from "@/lib/clean/evidence/learningEvidenceEvents";
import { supabase } from "@/lib/supabaseClient";
import { FAMILY_EVIDENCE_STORAGE_BUCKET } from "@/lib/familyEvidence";

export type CleanReportPdfEvidenceItem = {
  id: string;
  familyId?: string;
  learnerIds?: string[];
  title: string;
  observedOn: string | null;
  learnerLabel: string;
  learningArea: string | null;
  programTitle: string | null;
  segmentTitle: string | null;
  blockTitle: string | null;
  whatHappened: string;
  reflection: string | null;
  portfolioNote: string | null;
  sourceLabel?: string | null;
  pathwayLabel?: string | null;
  strandLabel?: string | null;
  stageLabel?: string | null;
  stepLabel?: string | null;
  progressLevel?: string | null;
  hasAttachment?: boolean;
  attachmentCount?: number;
  previewImageUrl?: string | null;
  previewImageStoragePath?: string | null;
  previewImageAlt?: string | null;
};

export type CleanReportPdfModel = {
  report: CleanReport;
  learnerLabel: string;
  reportingPeriod: CleanReportingPeriod | null;
  sections: CleanReportSection[];
  evidenceItems: CleanReportPdfEvidenceItem[];
  assessmentEvidenceItems?: LearningEvidenceEvent[];
  preparedOnLabel: string;
  statusLabel: string;
};

const MAX_PDF_EVIDENCE_IMAGE_BYTES = 2.5 * 1024 * 1024;
export const PDF_IMAGE_PREPARATION_CONCURRENCY = 4;

export type CleanReportPdfGenerationMetrics = {
  durationMs: number;
  imagePreparationMs: number;
  pdfAssemblyMs: number;
  evidenceCount: number;
  imageCount: number;
  preparedImageCount: number;
  failedImageCount: number;
  webpConversionCount: number;
};

export type GenerateCleanReportPdfOptions = {
  coverId?: string | null;
  rotations?: Record<string, number>;
  onMissingImages?: (ids: string[]) => void;
  onTiming?: (metrics: CleanReportPdfGenerationMetrics) => void;
};

export type PreparedEvidenceImageAsset = {
  format: "png" | "jpg";
  bytes: ArrayBuffer;
  convertedFromWebp: boolean;
};

function safe(value: unknown) {
  return String(value ?? "").trim();
}

function normalizeText(value: string | null | undefined) {
  return safe(value)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cleanParentFacingEvidenceText(value: string | null | undefined) {
  return evidenceTextForSharing(normalizeText(value)
    .replace(/(?:^|\s)Source\s*:\s*(?:calendar|my-capture|my_capture|learning moment|my_pathways|worksheet_evidence)\b/gi, " ")
    .replace(/(?:^|\s)(?:Parent\s+note\s*:\s*){2,}/gi, " Parent note: "));
}

type CleanReflectionPresentation = {
  parent: string | null;
  learner: string | null;
  generic: string | null;
};

export function parseCleanReportReflection(value: string | null | undefined): CleanReflectionPresentation {
  const cleaned = cleanParentFacingEvidenceText(value);
  if (!cleaned) return { parent: null, learner: null, generic: null };
  const parent = cleaned.match(/Parent\s+note\s*:\s*([\s\S]*?)(?=Learner\s+reflection\s*:|$)/i)?.[1]?.trim() || null;
  const learner = cleaned.match(/Learner\s+reflection\s*:\s*([\s\S]*)$/i)?.[1]?.trim() || null;
  if (parent || learner) return { parent, learner, generic: null };
  return { parent: null, learner: null, generic: cleaned.replace(/^(?:Parent\s+note\s*:\s*)+/i, "").trim() || null };
}

function sanitizeFilePart(value: string, fallback: string) {
  const clean = safe(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return clean || fallback;
}

function formatDateLabel(value: string | null | undefined) {
  const clean = safe(value);
  if (!clean) return "Not set";
  const date = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(date.getTime())) return clean;
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatDateRange(start: string | null, end: string | null) {
  if (!start || !end || start === end) return (start || end) ? formatDateLabel(start || end) : "";
  const options = {day:"numeric", month:"long", year:"numeric"} as const;
  const first = new Date(start+"T00:00:00"), last = new Date(end+"T00:00:00");
  if (Number.isNaN(+first) || Number.isNaN(+last) || first > last) return [start,end].map(formatDateLabel).join(" – ");
  return new Intl.DateTimeFormat("en-AU", options).formatRange(first, last).replace(/\s*–\s*/g,"–");
}

function selectedEntries(count: number) {
  const words = ["No","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten"];
  return (words[count] ?? String(count)) + " selected " + (count === 1 ? "entry" : "entries");
}

function journalNotes(item: CleanReportPdfEvidenceItem): Note[] {
  const reflection = parseCleanReportReflection(item.reflection);
  return [
    {title:"Recorded observation", value:cleanParentFacingEvidenceText(item.whatHappened)},
    {title:"Learner reflection", value:reflection.learner ?? "", quote:true},
    {title:"Parent reflection", value:reflection.parent ?? ""},
    {title:"Reflection", value:reflection.generic ?? ""},
    {title:"Parent note", value:cleanParentFacingEvidenceText(item.portfolioNote)},
  ].filter(note => note.value);
}

export function inferImageFormat(url: string, contentType: string | null) {
  const normalizedContentType = safe(contentType).toLowerCase();
  const normalizedUrl = safe(url).split("?")[0]?.toLowerCase() ?? "";
  if (normalizedContentType.includes("png") || normalizedUrl.endsWith(".png")) return "png";
  if (
    normalizedContentType.includes("jpeg") ||
    normalizedContentType.includes("jpg") ||
    normalizedUrl.endsWith(".jpg") ||
    normalizedUrl.endsWith(".jpeg")
  ) {
    return "jpg";
  }
  if (normalizedContentType.includes("webp") || normalizedUrl.endsWith(".webp")) return "webp";
  return null;
}

async function convertBrowserImageToJpeg(blob: Blob) {
  if (typeof document === "undefined" || typeof Image === "undefined") return null;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Unable to decode evidence image."));
      element.src = objectUrl;
    });
    const maxDimension = 1600;
    const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return jpeg ? jpeg.arrayBuffer() : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function mapWithConcurrency<T, R>(
  values: readonly T[],
  limit: number,
  map: (value: T, index: number) => Promise<R>,
) {
  const concurrency = Math.max(1, Math.floor(limit) || 1);
  const results = new Array<R>(values.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < values.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await map(values[index]!, index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, () => worker()),
  );
  return results;
}

function getEvidenceImageSourceKey(item: CleanReportPdfEvidenceItem) {
  const directUrl = safe(item.previewImageUrl);
  if (directUrl) return `url:${directUrl}`;

  const storagePath = safe(item.previewImageStoragePath);
  return storagePath ? `storage:${storagePath}` : null;
}

async function getEvidenceThumbnailUrl(item: CleanReportPdfEvidenceItem) {
  const directUrl = safe(item.previewImageUrl);
  if (directUrl) return directUrl;

  const storagePath = safe(item.previewImageStoragePath);
  if (!storagePath || typeof window === "undefined") return null;

  try {
    const response = await supabase.storage
      .from(FAMILY_EVIDENCE_STORAGE_BUCKET)
      .createSignedUrl(storagePath, 10 * 60);
    return safe(response.data?.signedUrl) || null;
  } catch {
    return null;
  }
}

async function prepareEvidenceImageAsset(
  item: CleanReportPdfEvidenceItem,
): Promise<PreparedEvidenceImageAsset | null> {
  const url = await getEvidenceThumbnailUrl(item);
  if (!url || typeof window === "undefined") return null;

  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return null;

    const contentLength = Number(response.headers.get("content-length") || "0");
    if (contentLength > MAX_PDF_EVIDENCE_IMAGE_BYTES) return null;

    const contentType = response.headers.get("content-type");
    const format = inferImageFormat(url, contentType);
    if (!format) return null;

    const blob = await response.blob();
    const convertedFromWebp = format === "webp";
    const bytes = convertedFromWebp ? await convertBrowserImageToJpeg(blob) : await blob.arrayBuffer();
    if (!bytes) return null;
    if (!bytes.byteLength || bytes.byteLength > MAX_PDF_EVIDENCE_IMAGE_BYTES) return null;

    return {
      format: format === "png" ? "png" : "jpg",
      bytes,
      convertedFromWebp,
    };
  } catch {
    return null;
  }
}

export async function prepareEvidenceImageAssets(
  items: CleanReportPdfEvidenceItem[],
  prepare: (item: CleanReportPdfEvidenceItem) => Promise<PreparedEvidenceImageAsset | null> =
    prepareEvidenceImageAsset,
) {
  const sourceItems = new Map<string, CleanReportPdfEvidenceItem>();
  items.forEach((item) => {
    const key = getEvidenceImageSourceKey(item);
    if (key && !sourceItems.has(key)) sourceItems.set(key, item);
  });

  const entries = [...sourceItems.entries()];
  const assets = await mapWithConcurrency(
    entries,
    PDF_IMAGE_PREPARATION_CONCURRENCY,
    async ([key, item]) => {
      try {
        return [key, await prepare(item)] as const;
      } catch {
        return [key, null] as const;
      }
    },
  );

  return new Map(assets);
}

async function embedPreparedEvidenceImage(
  doc: PDFDocument,
  asset: PreparedEvidenceImageAsset | null | undefined,
) {
  if (!asset) return null;
  try {
    return asset.format === "png"
      ? await doc.embedPng(asset.bytes)
      : await doc.embedJpg(asset.bytes);
  } catch {
    return null;
  }
}

export function buildCleanReportPdfFilename(
  learnerLabel: string | null | undefined,
  reportingPeriodTitle: string | null | undefined,
) {
  const learnerPart = sanitizeFilePart(learnerLabel || "", "Learner");
  const periodPart = sanitizeFilePart(reportingPeriodTitle || "", "Report");
  return `MyLearna-Learning-Report-${learnerPart}-${periodPart}.pdf`;
}

export function buildCleanLearningRecordPdfFilename(
  learnerLabel: string | null | undefined,
  generatedOn: string | null | undefined,
) {
  const learnerPart = sanitizeFilePart(learnerLabel || "", "Learner");
  const datePart = sanitizeFilePart(generatedOn || "", new Date().toISOString().slice(0, 10));
  return `MyLearna-Learning-Record-${learnerPart}-${datePart}.pdf`;
}

export async function generateCleanReportPdfBytes(model: CleanReportPdfModel, options: GenerateCleanReportPdfOptions = {}) {
  const start = performance.now();
  const scope = model.report;
  const outsideScope = model.evidenceItems.some(item =>
    (item.familyId && item.familyId !== scope.familyId) || (item.learnerIds && !item.learnerIds.includes(scope.learnerId)));
  if (outsideScope || model.assessmentEvidenceItems?.some(item => item.familyId !== scope.familyId || item.learnerId !== scope.learnerId) ||
      (model.reportingPeriod && (model.reportingPeriod.familyId !== scope.familyId || model.reportingPeriod.learnerId !== scope.learnerId))) {
    throw new Error("The report selection changed. Reopen the selected learner’s report and try again.");
  }
  const prepared = await prepareEvidenceImageAssets(model.evidenceItems);
  const imagePreparationMs = performance.now() - start;
  const doc = await PDFDocument.create();
  const name = model.learnerLabel.trim() || "Learner";
  const title = `${name}’s learning record`;
  doc.setTitle(title); doc.setAuthor("MyLearna Homeschool"); doc.setLanguage("en-AU");
  const pages = new LearningRecordPages(doc, await learningRecordBrand(doc),
    [name, model.reportingPeriod?.title].filter(Boolean).join(" · "), model.statusLabel);
  const embeds = new Map<string, PDFImage>();
  for (const [key, asset] of prepared) {
    const image = await embedPreparedEvidenceImage(doc, asset);
    if (image) embeds.set(key, image);
  }
  const samples = model.evidenceItems;
  const checks = model.assessmentEvidenceItems ?? [];
  const imageFor = (item: CleanReportPdfEvidenceItem) => embeds.get(getEvidenceImageSourceKey(item) ?? "");
  const missing = samples.filter(item => getEvidenceImageSourceKey(item) && !imageFor(item));
  options.onMissingImages?.(missing.map(item => item.id));
  const turns = (id: string) => options.rotations?.[id] ?? 0;
  const firstImage = samples.find(item => imageFor(item));
  const cover = options.coverId === undefined ? firstImage : samples.find(item => item.id === options.coverId);
  const coverImage = cover && imageFor(cover);
  const featuredId = (coverImage ? cover : firstImage)?.id;
  const sections = sectionsForReport(model.sections, model.report);
  const dates = [...samples.map(item => item.observedOn), ...checks.map(item => item.evidenceDate?.slice(0, 10))]
    .filter((value): value is string => Boolean(value)).sort();
  const period = model.reportingPeriod;
  pages.space(5); pages.label("Family learning record"); pages.space(1);
  pages.coverTitle(name);
  pages.space(11);
  if (period) pages.text(period.title, "P", 15, "muted");
  if (cover && coverImage) {
    pages.space(22);
    pages.plate(coverImage, cover.previewImageAlt || cover.title, turns(cover.id), true);
    pages.caption("From the learning journal", `A detail from ${cover.title}${cover.observedOn ? ", filed on "+formatDateLabel(cover.observedOn) : ""}.`);
  }
  pages.space(24);
  const description = [
    samples.length ? `Journal entries selected for ${name}’s learning record.` : "",
    checks.length ? `${checks.length} selected pathway ${checks.length === 1 ? "check" : "checks"}.` : "",
  ].filter(Boolean).join(" ");
  pages.coverDetails(selectedEntries(samples.length), description, [
    ["Reporting period", period ? formatDateRange(period.startsOn, period.endsOn) : ""],
    ["Dates of selected evidence", dates.length ? formatDateRange(dates[0],dates[dates.length-1]) : ""],
    ["Prepared", model.preparedOnLabel],
  ]);

  const detailed: CleanReportPdfEvidenceItem[] = [];
  if (samples.length) {
    pages.newPage(); pages.sectionTitle("Evidence index", "The selected records");
    const areaCounts = new Map<string, number>();
    for (const item of samples) {
      const key = item.learningArea?.trim() || "Learning area unrecorded";
      areaCounts.set(key, (areaCounts.get(key) ?? 0) + 1);
    }
    pages.space(4);
    pages.text([...areaCounts].map(([area,count]) => `${area} (${count})`).join(" · ") +
      ". Titles and observations come from the selected journal entries.", "P",11.6,"muted");
    pages.space(19);
    for (const item of samples) {
      const notes = journalNotes(item);
      const title = item.title || "Learning entry";
      const meta = [item.learningArea ? "Learning area · "+item.learningArea : "Learning area unrecorded", item.stepLabel, item.progressLevel].filter(Boolean).join(" · ");
      const status = !imageFor(item) && (getEvidenceImageSourceKey(item) ? "Image unavailable in this copy." :
        item.hasAttachment ? "Attachment recorded in Portfolio." : "");
      const hasDetail = item.id === featuredId || title.length > 65 || meta.length > 95 || notes.length > 2 ||
        notes.some(note => note.value.length > 120 || note.value.split("\n").length > 3);
      const date = item.observedOn ? formatDateLabel(item.observedOn) : "";
      if (hasDetail) {
        detailed.push(item);
        pages.reserve(132); pages.rule(); pages.space(13);
        if (date) pages.text(date, "P",10,"muted",true);
        pages.workSampleLink(item.id);
        // The full original title and all metadata are printed on the linked work sample.
        pages.columns([{x:48,width:345,parts:[{value:title.length > 65 ? title.slice(0,64)+"…" : title,role:"H3",size:17,font:"bold"},
          {value:meta.length > 95 ? meta.slice(0,94)+"…" : meta,size:9.6,tint:"muted"}]}]);
      } else {
        const image = imageFor(item);
        pages.notes(notes,true,image ? {image,alt:item.previewImageAlt || title,turns:turns(item.id)} : undefined, [
          {value:date,size:10,font:"extra",tint:"muted"},
          {value:title,role:"H3",size:19,font:"bold"},
          {value:meta,size:9.6,tint:"muted",after:7},
          ...(status ? [{value:status,size:9.6,after:4}] : []),
        ]);
      }
      pages.space(16);
    }
    const placeholders = samples.filter(item => journalNotes(item).some(note => /^(test|testing)[.!]?$/i.test(note.value.trim())));
    if (placeholders.length) {
      pages.reviewNote(`${placeholders.length === 1 ? "One entry contains" : placeholders.length + " entries contain"} a note reading “Test” or “Testing”. You may want to add context before sharing.`);
    }
  }
  for (const item of detailed) {
    pages.newPage(); pages.anchor(item.id); pages.sectionTitle("Work sample",item.title || "Learning entry");
    pages.space(4);
    pages.text([item.observedOn && formatDateLabel(item.observedOn), item.learningArea && "Learning area: "+item.learningArea, item.stepLabel, item.progressLevel].filter(Boolean).join("   ·   "),"P",11.6,"muted");
    const image = imageFor(item);
    if (image) {
      pages.space(14); pages.plate(image,item.previewImageAlt || item.title,turns(item.id));
      pages.caption("The original work", "Full image from the learning journal.");
    } else if (getEvidenceImageSourceKey(item)) pages.text("Image unavailable in this copy.","P",10,"muted");
    else if (item.hasAttachment) pages.text("Attachment recorded in Portfolio.","P",10,"muted");
    const notes = journalNotes(item);
    if (notes.length) {
      pages.space(15); pages.rule(); pages.space(12);
      pages.notes(notes.map(note => note.quote ? {...note,value:"“"+note.value+"”"} : note));
    }
  }
  if (checks.length) { pages.reserve(84); pages.text("Pathway progress", "H2", 19); }
  for (const entry of checks) {
    pages.reserve(72);
    pages.text(entry.stepTitle || entry.title || "Pathway check", "H3", 14);
    pages.text([entry.evidenceDate && formatDateLabel(entry.evidenceDate.slice(0,10)), entry.subject, entry.strand,
      entry.stepNumber && `Step ${entry.stepNumber}`].filter(Boolean).join(" · "), "P", 10, "muted");
    pages.text(`Result: ${entry.correctCount} / ${entry.questionCount} correct · Support recommended: ${entry.supportRecommendedCount} · Not sure: ${entry.notSureCount}`);
    if (entry.parentJudgement) pages.text(`Parent judgement: ${entry.parentJudgement}`);
    pages.space(8);
  }
  for (const section of sections.filter(section => !isReportReflection(section)).sort((a,b) => a.sortOrder-b.sortOrder)) {
    pages.block(section.heading || "Report section", section.content);
  }
  const voices = openingReflections(sections, name);
  if (voices.length) {
    pages.newPage(); pages.sectionTitle("Family reflections", "Looking back"); pages.space(12);
    for (const reflection of voices) pages.block(reflection.title, reflection.text, reflection.attribution);
  }
  pages.finish();
  const bytes = await doc.save();
  options.onTiming?.({ durationMs: performance.now()-start, imagePreparationMs, pdfAssemblyMs: performance.now()-start-imagePreparationMs,
    evidenceCount: samples.length, imageCount: prepared.size, preparedImageCount: embeds.size, failedImageCount: prepared.size-embeds.size,
    webpConversionCount: [...prepared.values()].filter(asset => asset?.convertedFromWebp).length });
  return bytes;
}
