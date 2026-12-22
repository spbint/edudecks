"use client";

import Link from "next/link";
import {helpNodes,readHelp} from "./learning-studio/progress";
import {familyCycles} from "./learning-studio/familyCycles";
import {resolveStudio} from "./learning-studio/navigation";
import FamilyWeek from "./learning-studio/FamilyWeek";
import type {Destination} from "./learning-studio/week";
import {loadWeek} from "./learning-studio/loadWeek";
import Studio from "./learning-studio/Studio";
import {individual,type Goal,type Sample} from "./learning-studio/model";
import {encodePathwayContextNodeIds} from "@/lib/clean/evidence/curriculumContext";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCleanFamilyWorkspace } from "@/app/components/clean/CleanFamilyWorkspaceProvider";
import V2LoadingState from "@/app/components/clean/design-v2/V2LoadingState";
import CleanPathwayProgressConfirmation from "@/app/components/clean/CleanPathwayProgressConfirmation";
import { listCleanAssessmentSkillStatuses } from "@/lib/clean/assessments/client";
import { listAssessmentAttemptsForLearner } from "@/lib/clean/assessments/attemptClient";
import type { CleanAssessmentAttempt } from "@/lib/clean/assessments/attemptTypes";
import type { CleanAssessmentSkillStatus } from "@/lib/clean/assessments/types";
import {
  buildPathwayCaptureContext,
  buildPathwayCaptureSearchParams,
} from "@/lib/clean/evidence/curriculumContext";
import {
  listCleanEvidenceEntries,
  subscribeToCleanEvidenceChanges,
  shouldRefreshCleanEvidenceForLearner,
} from "@/lib/clean/evidence/client";
import type { CleanEvidenceEntry } from "@/lib/clean/evidence/types";
import { listLearningQueueItems } from "@/lib/clean/onDeck/client";
import type { LearningQueueItem } from "@/lib/clean/onDeck/learningQueue";
import type { Learner } from "@/lib/clean/learners/types";
import {
  CLEAN_SCHEMA_NOT_INSTALLED_MESSAGE,
  normalizeCleanErrorMessage,
} from "@/lib/clean/family/client";
import { buildLearningIntelligenceSummary } from "@/lib/clean/curriculum/learningIntelligenceSummary";
import { buildExplainableProgressStory } from "@/lib/clean/pathways/explainableProgressStory";
import {
  getDefaultCurrentPathwayStepIds,
  selectCurrentLearningCandidates,
} from "@/lib/clean/pathways/currentLearningCandidates";
import { readPathwayPlacements } from "@/lib/clean/pathways/pathwayPlacement";
import { listComparableLearningObservations } from "@/lib/clean/pathways/learningObservationHistory";
import {
  buildActionablePathwayRecommendation,
} from "@/lib/clean/pathways/pathwayRecommendationNavigation";
import { getAllPathwaySteps } from "@/lib/clean/pathways/pathwayStepRegistry";
import type { PathwayStageKey } from "@/lib/clean/pathways/mathematicsNumberPrototype";
import { buildUnifiedPathwayStepStateIndex, type UnifiedPathwayStepStateIndex } from "@/lib/clean/pathways/pathwayStepState";
import {
  buildCleanCoverageRecordPdfFilename,
  buildCurriculumCoveragePdfModel,
  CURRICULUM_COVERAGE_EMPTY_COPY,
  generateCurriculumCoveragePdfBytes,
} from "@/lib/clean/outputs/curriculumCoveragePdf";
import type { LearningEvidenceResultV1 } from "@/lib/clean/educationalIntelligence/learningEvidenceResult";
import { projectMyLearnaReadOnlyIntelligence } from "@/lib/clean/educationalIntelligence/myLearnaReadOnlyIntelligence";
import { listCanonicalLearningEvidenceHistory } from "@/lib/clean/educationalIntelligence/persistence/learningEvidenceHistoryClient";
import { buildLearnerContextHref } from "@/lib/clean/learners/learnerContextHref";
import {
  buildWhereWeAreSubjectSummaries,
  type WhereWeAreSubjectSummary,
} from "@/lib/clean/learna/whereWeAre";
import { pathwayResourceAvailabilityLabel } from "@/lib/clean/resources/worksheetResources";
import { trackProductEvent } from "@/lib/clean/analytics/productAnalytics";

const cardStyle: React.CSSProperties = {
  border: "1px solid #e7eaf2",
  borderRadius: 20,
  background: "#ffffff",
  boxShadow: "0 8px 24px rgba(23,32,75,0.05)",
  padding: "clamp(16px, 3vw, 24px)",
};

const primaryActionStyle: React.CSSProperties = {
  minHeight: 46,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 14,
  padding: "10px 16px",
  border: "1px solid #17204b",
  background: "#17204b",
  color: "#ffffff",
  fontSize: 14,
  fontWeight: 800,
  textDecoration: "none",
};

const secondaryActionStyle: React.CSSProperties = {
  ...primaryActionStyle,
  borderColor: "#cbd5e1",
  background: "#ffffff",
  color: "#17204b",
};

const quietTextStyle: React.CSSProperties = {
  color: "#5b6478",
  lineHeight: 1.65,
};

const LEARNING_INTELLIGENCE_LOOP = [
  "Understand",
  "Learn",
  "Capture",
  "Recheck",
  "See change",
  "Report",
] as const;

function safe(value: unknown) {
  return String(value ?? "").trim();
}

function learnerDisplayName(learner: Learner | null) {
  if (!learner) return "Learner";
  const givenName = safe(learner.preferredName) || safe(learner.firstName) || "Learner";
  const surname = safe(learner.surname);
  return surname && surname.toLowerCase() !== givenName.toLowerCase()
    ? `${givenName} ${surname}`
    : givenName;
}

function dateLabel(value: string | null | undefined) {
  const text = safe(value);
  if (!text) return "Date not recorded";
  const date = new Date(text.length === 10 ? `${text}T00:00:00` : text);
  if (Number.isNaN(date.getTime())) return text;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function evidenceTitle(entry: CleanEvidenceEntry) {
  return safe(entry.title) || safe(entry.whatHappened).slice(0, 90) || "Saved learning record";
}

function isRecent(value: string | null | undefined) {
  const parsed = Date.parse(safe(value));
  return Number.isFinite(parsed) && Date.now() - parsed <= 30 * 86400000;
}

function learnerPath(path: string, learnerId: string) {
  return buildLearnerContextHref(path, learnerId);
}

type NextStep = ReturnType<typeof buildLearningIntelligenceSummary>["nextLearningSteps"][number];

function candidateToNextStep(candidate: ReturnType<typeof selectCurrentLearningCandidates>[number]): NextStep {
  const step = candidate.registryItem;
  return {
    key: step.id,
    subjectKey: step.subjectKey,
    subjectTitle: step.subjectTitle,
    strandKey: step.strandKey,
    strandTitle: step.strandTitle,
    stageKey: step.stageKey,
    stageTitle: step.stageTitle,
    pathwayStepId: step.id,
    stepTitle: step.stepTitle,
    stepDescription: step.stepDescription,
    reason: candidate.source,
    href: "/my-learna",
  };
}

function pathwayPath(learnerId: string, nextStep: Pick<NextStep,"subjectKey"|"strandKey"|"stageKey"|"pathwayStepId"> | null) {
  const params = new URLSearchParams();
  if (learnerId) params.set("learnerId", learnerId);
  if (nextStep) {
    params.set("subject", nextStep.subjectKey);
    params.set("pathway", nextStep.strandKey);
    params.set("stage", nextStep.stageKey);
    params.set("pathwayStepId", nextStep.pathwayStepId);
  }
  const query = params.toString();
  return query ? `/my-pathways?${query}` : "/my-pathways";
}

function pathwayCapturePath(learnerId: string, step: NextStep) {
  const context = buildPathwayCaptureContext({
    subjectKey: step.subjectKey,
    subjectLabel: step.subjectTitle,
    pathwayKey: step.strandKey,
    pathwayLabel: step.strandTitle,
    stageKey: step.stageKey,
    stageLabel: step.stageTitle,
    pathwayStepId: step.pathwayStepId,
    stepKey: step.pathwayStepId.split("::").at(-1) || step.pathwayStepId,
    stepTitle: step.stepTitle,
    stepMeaning: step.stepDescription,
  });
  if (!context) return learnerPath("/my-capture", learnerId);
  const params = buildPathwayCaptureSearchParams(context, {
    learnerId,
    learningAreaKey: step.subjectKey,
    learningAreaLabel: step.subjectTitle,
  });
  params.set("returnTo", `/my-learna?learner_id=${encodeURIComponent(learnerId)}`);
  return `/my-capture?${params.toString()}`;
}

function pathwayEvidencePath(learnerId: string) {
  return learnerPath("/my-portfolio", learnerId);
}

function downloadPdf(bytes: Uint8Array, filename: string) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const url = window.URL.createObjectURL(new Blob([buffer], { type: "application/pdf" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.click();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

function Disclosure({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const contentId = `${id}-content`;

  return (
    <section style={cardStyle}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((current) => !current)}
        style={{
          width: "100%",
          minHeight: 48,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          padding: 0,
          border: 0,
          background: "transparent",
          color: "#17204b",
          textAlign: "left",
          cursor: "pointer",
        }}
      >
        <span style={{ display: "grid", gap: 4 }}>
          <strong style={{ fontSize: 17 }}>{title}</strong>
          <span style={{ ...quietTextStyle, fontSize: 13 }}>{description}</span>
        </span>
        <span aria-hidden="true" style={{ fontSize: 22, lineHeight: 1 }}>{open ? "−" : "+"}</span>
      </button>
      {open ? <div id={contentId} style={{ display: "grid", gap: 14, marginTop: 18 }}>{children}</div> : null}
    </section>
  );
}

function EmptyWorkspace({
  title,
  body,
  href,
  label,
}: {
  title: string;
  body: string;
  href?: string;
  label?: string;
}) {
  return (
    <section style={cardStyle}>
      <h2 className="family-section-heading" style={{ margin: 0, color: "#17204b", }}>{title}</h2>
      <p style={{ ...quietTextStyle, margin: "10px 0 0" }}>{body}</p>
      {href && label ? <div style={{ marginTop: 16 }}><Link href={href} style={primaryActionStyle}>{label}</Link></div> : null}
    </section>
  );
}

function stepLabel(step: WhereWeAreSubjectSummary["workingOn"]) {
  if (!step) return "No current learning step yet.";
  return step.legacyStepNumber
    ? `Step ${step.legacyStepNumber} - ${step.stepTitle}`
    : step.stepTitle;
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function WhereWeAreSection({
  learnerName,
  summaries,
  pathwaysHref,
  onDeckHref,
  userId,
}: {
  learnerName: string;
  summaries: WhereWeAreSubjectSummary[];
  pathwaysHref: string;
  onDeckHref: string;
  userId: string | null;
}) {
  return (
    <section
      aria-labelledby="where-we-are-heading"
      data-where-we-are-summary="true"
      style={{ display: "grid", gap: 12 }}
    >
      <div style={{ display: "grid", gap: 5, padding: "4px 2px" }}>
        <p style={{ margin: 0, color: "#6c4df6", fontSize: 12, fontWeight: 850, letterSpacing: "0.08em", textTransform: "uppercase" }}>Learning overview</p>
        <h2 className="family-section-heading" id="where-we-are-heading" style={{ margin: 0, color: "#17204b", }}>What we currently know about {learnerName}&apos;s learning</h2>
        <p style={{ ...quietTextStyle, margin: 0 }}>See the current learning position, the evidence around it and the next useful step for each active area.</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
        {summaries.map((summary) => {
          const hasCurrentStep = Boolean(summary.workingOn);
          return (
            <article
              key={summary.subjectKey}
              data-where-we-are-subject={summary.subjectKey}
              style={{ ...cardStyle, display: "grid", gap: 14, alignContent: "start" }}
            >
              <div style={{ display: "grid", gap: 5 }}>
                <p style={{ margin: 0, color: "#64748b", fontSize: 12, fontWeight: 850, letterSpacing: "0.08em", textTransform: "uppercase" }}>{summary.subjectTitle}</p>
                {summary.workingOn ? (
                  <p style={{ margin: 0, color: "#475569", fontSize: 13, fontWeight: 750 }}>
                    {summary.workingOn.strandTitle} - {summary.workingOn.stageTitle}
                  </p>
                ) : null}
              </div>
              <div role="group" aria-label={`${summary.subjectTitle} working on`} style={{ display: "grid", gap: 6 }}>
                <span style={{ color: "#64748b", fontSize: 12, fontWeight: 850, letterSpacing: "0.08em", textTransform: "uppercase" }}>Working on</span>
                <strong style={{ color: "#17204b", fontSize: hasCurrentStep ? 22 : 18, lineHeight: 1.2 }}>{stepLabel(summary.workingOn)}</strong>
              </div>
              <div role="group" aria-label={`${summary.subjectTitle} up next`} style={{ display: "grid", gap: 5, borderTop: "1px solid #e7eaf2", paddingTop: 12 }}>
                <span style={{ color: "#64748b", fontSize: 12, fontWeight: 850, letterSpacing: "0.08em", textTransform: "uppercase" }}>Up next</span>
                <span style={{ color: "#334155", fontSize: 15, fontWeight: 750 }}>
                  {summary.upNext ? stepLabel(summary.upNext) : "No next step suggested yet."}
                </span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <span style={{ padding: "7px 9px", borderRadius: 999, background: "#f8fafc", border: "1px solid #e2e8f0", color: "#475569", fontSize: 13, fontWeight: 750 }}>
                  {countLabel(summary.onDeckCount, "item", "items")} On Deck
                </span>
                <span style={{ padding: "7px 9px", borderRadius: 999, background: "#f8fafc", border: "1px solid #e2e8f0", color: "#475569", fontSize: 13, fontWeight: 750 }}>
                  {countLabel(summary.recentLearningCount, "recent learning record", "recent learning records")}
                </span>
                {summary.resourceType ? (
                  <span style={{ padding: "7px 9px", borderRadius: 999, background: "#eff6ff", border: "1px solid #bfdbfe", color: "#1d4ed8", fontSize: 13, fontWeight: 800 }}>
                    {pathwayResourceAvailabilityLabel(summary.resourceType)}
                  </span>
                ) : null}
              </div>
              {summary.onDeckTitles.length ? (
                <ul style={{ margin: 0, paddingLeft: 18, color: "#475569", display: "grid", gap: 4, fontSize: 13 }}>
                  {summary.onDeckTitles.map((title) => <li key={title}>{title}</li>)}
                </ul>
              ) : null}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                {summary.openStepHref ? (
                  <Link
                    href={summary.openStepHref}
                    style={primaryActionStyle}
                    onClick={() => {
                      trackProductEvent(
                        "where_we_are_step_opened",
                        {
                          subjectKey: summary.subjectKey,
                          strandKey: summary.workingOn?.strandKey || null,
                          stageKey: summary.workingOn?.stageKey || null,
                          stepKey: summary.workingOn?.stepKey || null,
                          pathwayStepId: summary.workingOn?.id || null,
                          hasNextStep: Boolean(summary.upNext),
                          hasOnDeck: summary.onDeckCount > 0,
                        },
                        userId,
                      );
                    }}
                  >
                    Open step
                  </Link>
                ) : (
                  <Link href={pathwaysHref} style={secondaryActionStyle}>Choose from Pathways</Link>
                )}
                {summary.onDeckCount ? <Link href={onDeckHref} style={secondaryActionStyle}>View On Deck</Link> : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function CurrentLearningCard({
  step,
  stepIndex,
  attempts,
  learnerId,
  familyId,
  onProgressSaved,
}: {
  step: NextStep;
  stepIndex: UnifiedPathwayStepStateIndex;
  attempts: CleanAssessmentAttempt[];
  learnerId: string;
  familyId: string;
  onProgressSaved: () => void;
}) {
  const [whyOpen, setWhyOpen] = useState(false);
  const [checkHistoryOpen, setCheckHistoryOpen] = useState(false);
  const story = buildExplainableProgressStory({
    pathwayStepId: step.pathwayStepId,
    stepState: stepIndex.get(step.pathwayStepId),
    attempts,
  });
  const registryStep = getAllPathwaySteps().find((candidate) => candidate.id === step.pathwayStepId);
  const recommendation = registryStep
    ? buildActionablePathwayRecommendation({
        learnerId,
        step: registryStep,
        autoCheckStatus: story.latestCheck?.factualStatus || null,
        parentProgress: story.currentProgress,
      })
    : null;
  const latestCheckStatus = story.latestCheck?.factualStatus || "Not checked yet";
  const hasParentConfirmation = story.currentProgressSource === "parent-confirmation";
  const comparableObservations = listComparableLearningObservations({
    attempts,
    learnerId,
    subjectKey: step.subjectKey,
    strandKey: step.strandKey,
    stageKey: step.stageKey,
    pathwayStepId: step.pathwayStepId,
    stepKey: step.pathwayStepId.split("::").at(-1) || step.pathwayStepId,
  });
  const visibleObservations = comparableObservations.slice(0, checkHistoryOpen ? 12 : 3);
  const whyId = `why-this-is-shown-${step.pathwayStepId.replace(/[^a-z0-9]+/gi, "-")}`;

  return <article style={{ ...cardStyle, display: "grid", gap: 14 }} data-current-learning-card={step.pathwayStepId}>
    <div style={{ display: "grid", gap: 5 }}>
      <p style={{ margin: 0, color: "#6c4df6", fontSize: 12, fontWeight: 850, letterSpacing: "0.08em", textTransform: "uppercase" }}>{step.subjectTitle}{step.strandTitle ? ` · ${step.strandTitle}` : ""}</p>
      <h3 style={{ margin: 0, color: "#17204b", fontSize: 20 }}>{step.stepTitle}</h3>
    </div>
    <section
      aria-label="Current learning signals"
      style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}
    >
      <div role="group" aria-label="Latest check" style={{ display: "grid", gap: 4, border: "1px solid #dbe4f0", borderRadius: 14, padding: 12, background: "#f8fafc" }}>
        <span style={{ color: "#64748b", fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" }}>Latest check</span>
        <strong style={{ color: "#17204b", fontSize: 18 }}>{latestCheckStatus}</strong>
        {story.latestCheck?.completedAt ? <span style={{ ...quietTextStyle, fontSize: 13 }}>Checked {dateLabel(story.latestCheck.completedAt)}</span> : <span style={{ ...quietTextStyle, fontSize: 13 }}>Not checked yet</span>}
      </div>
      <div role="group" aria-label="Your confirmation" style={{ display: "grid", gap: 4, border: "1px solid #dbe4f0", borderRadius: 14, padding: 12, background: "#f8fafc" }}>
        <span style={{ color: "#64748b", fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" }}>Your confirmation</span>
        <strong style={{ color: "#17204b", fontSize: 18 }}>{hasParentConfirmation ? story.currentProgress : "Not confirmed yet"}</strong>
        {hasParentConfirmation ? <span style={{ ...quietTextStyle, fontSize: 13 }}>Confirmed {dateLabel(story.currentProgressConfirmedAt)}</span> : <span style={{ ...quietTextStyle, fontSize: 13 }}>No parent confirmation saved</span>}
      </div>
    </section>
    <p style={{ ...quietTextStyle, margin: 0, fontSize: 14 }}>{story.supportingEvidenceCount} {story.supportingEvidenceCount === 1 ? "supporting learning record" : "supporting learning records"}{story.completedCheckCount ? ` · ${story.completedCheckCount} completed ${story.completedCheckCount === 1 ? "check" : "checks"}` : ""}</p>
    {story.hasSignalConflict ? <p role="status" style={{ margin: 0, color: "#7c2d12", fontSize: 13 }}>{story.conflictExplanation}</p> : null}
    {comparableObservations.length > 1 ? <section aria-label="Recent checks" style={{ display: "grid", gap: 8, borderTop: "1px solid #e7eaf2", paddingTop: 12 }}>
      <strong style={{ color: "#17204b", fontSize: 15 }}>Recent checks</strong>
      <div style={{ display: "grid", gap: 7 }}>
        {visibleObservations.map((observation) => <div key={observation.attemptId} style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", color: "#5b6478", fontSize: 14 }}>
          <span>{dateLabel(observation.observedAt)} · MyLearna check</span>
          <strong style={{ color: "#17204b" }}>{observation.status}</strong>
        </div>)}
      </div>
      {comparableObservations.length > 3 ? <button type="button" onClick={() => setCheckHistoryOpen((open) => !open)} aria-expanded={checkHistoryOpen} style={{ ...secondaryActionStyle, width: "fit-content", cursor: "pointer" }}>{checkHistoryOpen ? "Show fewer checks" : "Show earlier checks"}</button> : null}
    </section> : null}
    <div style={{ display: "grid", gap: 8 }}>
      <span style={{ color: "#64748b", fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" }}>Recommended next learning</span>
      <strong style={{ color: "#17204b" }}>{recommendation?.targetStep.stepTitle || step.stepTitle}</strong>
      <Link
        href={recommendation?.href || pathwayPath(learnerId, step)}
        style={{ ...primaryActionStyle, width: "100%" }}
        data-pathways-recommendation-action={recommendation?.action || "open-pathways"}
      >
        {recommendation?.learningActionLabel || "Open next learning"}
      </Link>
    </div>
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
      <Link href={pathwayCapturePath(learnerId, step)} style={secondaryActionStyle}>Capture learning evidence</Link>
      <button type="button" onClick={() => setWhyOpen((open) => !open)} aria-expanded={whyOpen} aria-controls={whyId} style={{ ...secondaryActionStyle, cursor: "pointer" }}>Why this is shown</button>
      <Link href={pathwayEvidencePath(learnerId)} style={{ ...secondaryActionStyle, minHeight: 44 }}>Review Portfolio</Link>
    </div>
    {whyOpen ? <section id={whyId} aria-label={`Why this is shown for ${step.stepTitle}`} style={{ display: "grid", gap: 8, paddingTop: 2, borderTop: "1px solid #e7eaf2" }}>
      {story.currentProgressSource === "parent-confirmation" ? <p style={{ ...quietTextStyle, margin: 0 }}>Parent confirmation: {story.currentProgress} · {dateLabel(story.currentProgressConfirmedAt)}</p> : <p style={{ ...quietTextStyle, margin: 0 }}>No parent-confirmed progress has been saved.</p>}
      <p style={{ ...quietTextStyle, margin: 0 }}>Supporting evidence: {story.supportingEvidenceCount} learning records{story.latestEvidence ? ` · Latest: ${story.latestEvidence.title} · ${dateLabel(story.latestEvidence.observedOn)}` : ""}</p>
      {story.latestObservedProgress ? <p style={{ ...quietTextStyle, margin: 0 }}>Latest observed progress: {story.latestObservedProgress} · {dateLabel(story.latestObservedAt)}</p> : null}
      {story.latestCheck ? <p style={{ ...quietTextStyle, margin: 0 }}>Completed checks: {story.completedCheckCount} · Latest check: {story.latestCheck.itemCount ? `${story.latestCheck.correctCount} of ${story.latestCheck.itemCount} correct` : story.latestCheck.factualStatus} · {dateLabel(story.latestCheck.completedAt)}</p> : null}
      {story.hasSignalConflict ? <p style={{ margin: 0, color: "#7c2d12", fontSize: 13 }}>{story.conflictExplanation}</p> : null}
    </section> : null}
    <CleanPathwayProgressConfirmation
      familyId={familyId}
      learnerId={learnerId}
      subjectKey={step.subjectKey}
      stageKey={step.stageKey as PathwayStageKey}
      strandKey={step.strandKey}
      stepKey={step.pathwayStepId.split("::").at(-1) || step.pathwayStepId}
      pathwayStepId={step.pathwayStepId}
      confirmedStatus={stepIndex.get(step.pathwayStepId)?.assessmentStatusRecord?.status ?? null}
      evidenceSuggestion={stepIndex.get(step.pathwayStepId)?.latestEvidenceProgressLevel ?? null}
      actionLabel="Update progress"
      onSaved={onProgressSaved}
    />
  </article>;
}

export default function CleanMyLearnaWorkspace() {
  const workspace = useCleanFamilyWorkspace();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [jump,setJump]=useState<(Destination&{scope:string;version:number})|undefined>();
  const [selectedLearnerId, setSelectedLearnerId] = useState("");
  const [entries, setEntries] = useState<CleanEvidenceEntry[]>([]);
  const [assessmentStatuses, setAssessmentStatuses] = useState<CleanAssessmentSkillStatus[]>([]);
  const [assessmentAttempts, setAssessmentAttempts] = useState<CleanAssessmentAttempt[]>([]);
  const [canonicalResults, setCanonicalResults] = useState<LearningEvidenceResultV1[]>([]);
  const [pathwayPlacementIds, setPathwayPlacementIds] = useState<string[]>([]);
  const [onDeckItems, setOnDeckItems] = useState<LearningQueueItem[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [entriesRefreshing, setEntriesRefreshing] = useState(false);
  const [assessmentLoading, setAssessmentLoading] = useState(false);
  const [attemptsLoading, setAttemptsLoading] = useState(false);
  const [entriesError, setEntriesError] = useState<string | null>(null);
  const [assessmentError, setAssessmentError] = useState<string | null>(null);
  const [onDeckError, setOnDeckError] = useState<string | null>(null);
  const [coverageSubmitting, setCoverageSubmitting] = useState(false);
  const [coverageMessage, setCoverageMessage] = useState<string | null>(null);
  const [coverageError, setCoverageError] = useState<string | null>(null);
  const requestGenerationRef = useRef(0);
  const inFlightRefreshRef = useRef<{
    key: string;
    promise: Promise<void>;
  } | null>(null);
  const lastRefreshStartedAtRef = useRef(0);
  const loadedEvidenceKeyRef = useRef("");
  const loadedAssessmentKeyRef = useRef("");
  const loadedAttemptsKeyRef = useRef("");
  const loadedCanonicalResultsKeyRef = useRef("");
  const loadedOnDeckKeyRef = useRef("");
  const trackedWhereWeAreKeyRef = useRef("");

  const queryLearnerId = searchParams.get("learner_id") || searchParams.get("learnerId") || "";
  const pathname = usePathname();
  const pathwaysPathBase = pathname.startsWith("/clean-my-learna") ? "/clean-my-pathways" : "/my-pathways";
  const profileId = workspace.profile?.id ?? "";
  const launch=useMemo(()=>resolveStudio(searchParams,
    workspace.learners.filter(l=>l.familyId===profileId).map(l=>l.id),
    id=>getAllPathwaySteps().some(s=>s.id===id)),[searchParams,profileId,workspace.learners]);
  const requested=launch&&typeof launch==="object"?launch:undefined;
  const requestedGoal=requested?.goal;
  const appliedLaunch=useRef<string|undefined>(undefined);
  const launchKey=requested?JSON.stringify([profileId,requested]):undefined;
  const linkedGoal=useMemo(()=>requestedGoal?{goal:requestedGoal}:undefined,[requestedGoal]);
  const selectedLearner = workspace.learners.find((learner) => learner.id === selectedLearnerId) ?? null;
  const selectedLearnerName = learnerDisplayName(selectedLearner);

  useEffect(() => {
    if (!workspace.learners.length) {
      setSelectedLearnerId("");
      return;
    }
    if(appliedLaunch.current!==launchKey){
      appliedLaunch.current=launchKey;
      if(requested?.learner){setSelectedLearnerId(requested.learner);return}
    }
    if (selectedLearnerId && workspace.learners.some((learner) => learner.id === selectedLearnerId)) return;
    const queryLearner = workspace.learners.find((learner) => learner.id === queryLearnerId);
    const defaultLearner = workspace.learners.find((learner) => learner.id === workspace.profile?.defaultLearnerId);
    setSelectedLearnerId(queryLearner?.id || defaultLearner?.id || workspace.learners[0]?.id || "");
  }, [launchKey, requested?.learner, queryLearnerId, selectedLearnerId, workspace.learners, workspace.profile?.defaultLearnerId]);

  useEffect(() => {
    if (!selectedLearnerId) {
      setPathwayPlacementIds([]);
      return;
    }

    setPathwayPlacementIds(
      readPathwayPlacements()
        .filter((placement) => placement.learnerId === selectedLearnerId)
        .map((placement) => placement.pathwayStepId),
    );
  }, [selectedLearnerId]);

  const evidenceKey = profileId && selectedLearnerId
    ? `${profileId}:${selectedLearnerId}`
    : "";
  const onDeckKey = evidenceKey;
  const visibleEntries = useMemo(
    () => (loadedEvidenceKeyRef.current === evidenceKey ? entries : []),
    [entries, evidenceKey],
  );
  const visibleAssessmentStatuses = useMemo(
    () => (loadedAssessmentKeyRef.current === evidenceKey ? assessmentStatuses : []),
    [assessmentStatuses, evidenceKey],
  );
  const visibleAssessmentAttempts = useMemo(
    () => (loadedAttemptsKeyRef.current === evidenceKey ? assessmentAttempts : []),
    [assessmentAttempts, evidenceKey],
  );
  const visibleCanonicalResults = useMemo(
    () => (loadedCanonicalResultsKeyRef.current === evidenceKey ? canonicalResults : []),
    [canonicalResults, evidenceKey],
  );
  const visibleOnDeckItems = useMemo(
    () => (loadedOnDeckKeyRef.current === onDeckKey ? onDeckItems : []),
    [onDeckItems, onDeckKey],
  );

  const reloadLearnerData = useCallback(async ({ force = false }: { force?: boolean } = {}) => {
    if (!evidenceKey || !profileId || workspace.schemaMissing || workspace.requiresFamilyCreation) return;

    const existingRefresh = inFlightRefreshRef.current;
    if (existingRefresh?.key === evidenceKey) return existingRefresh.promise;

    const now = Date.now();
    if (!force && now - lastRefreshStartedAtRef.current < 1200) return;
    lastRefreshStartedAtRef.current = now;

    const generation = ++requestGenerationRef.current;
    const hasLoadedEvidence = loadedEvidenceKeyRef.current === evidenceKey;
    const hasLoadedAssessment = loadedAssessmentKeyRef.current === evidenceKey;
    const hasLoadedAttempts = loadedAttemptsKeyRef.current === evidenceKey;

    setEntriesError(null);
    setAssessmentError(null);
    setEntriesLoading(!hasLoadedEvidence);
    setEntriesRefreshing(hasLoadedEvidence);
    setAssessmentLoading(!hasLoadedAssessment);
    setAttemptsLoading(!hasLoadedAttempts);
    if (!hasLoadedEvidence) setEntries([]);
    if (!hasLoadedAssessment) setAssessmentStatuses([]);
    if (!hasLoadedAttempts) setAssessmentAttempts([]);
    if (loadedCanonicalResultsKeyRef.current !== evidenceKey) setCanonicalResults([]);

    const refreshPromise = Promise.all([
      listCleanEvidenceEntries(profileId, { learnerId: selectedLearnerId, limit: 250 })
        .then((nextEntries) => {
          if (generation !== requestGenerationRef.current) return;
          loadedEvidenceKeyRef.current = evidenceKey;
          setEntries(nextEntries);
        })
        .catch((error) => {
          if (generation !== requestGenerationRef.current) return;
          setEntriesError(normalizeCleanErrorMessage(error, "We could not load recent learning right now."));
        })
        .finally(() => {
          if (generation !== requestGenerationRef.current) return;
          setEntriesLoading(false);
          setEntriesRefreshing(false);
        }),
      listCleanAssessmentSkillStatuses(profileId, selectedLearnerId)
        .then((nextStatuses) => {
          if (generation !== requestGenerationRef.current) return;
          loadedAssessmentKeyRef.current = evidenceKey;
          setAssessmentStatuses(nextStatuses);
        })
        .catch((error) => {
          if (generation !== requestGenerationRef.current) return;
          setAssessmentError(normalizeCleanErrorMessage(error, "We could not load progress judgements right now."));
        })
        .finally(() => {
          if (generation !== requestGenerationRef.current) return;
          setAssessmentLoading(false);
        }),
      listAssessmentAttemptsForLearner(profileId, {
        learnerId: selectedLearnerId,
        status: "completed",
        limit: 250,
      })
        .then((nextAttempts) => {
          if (generation !== requestGenerationRef.current) return;
          loadedAttemptsKeyRef.current = evidenceKey;
          setAssessmentAttempts(nextAttempts);
        })
        .catch(() => {
          if (generation !== requestGenerationRef.current) return;
          setAssessmentAttempts([]);
        })
        .finally(() => {
          if (generation !== requestGenerationRef.current) return;
          setAttemptsLoading(false);
        }),
      listCanonicalLearningEvidenceHistory({
        familyId: profileId,
        learnerId: selectedLearnerId,
      })
        .then((results) => {
          if (generation !== requestGenerationRef.current) return;
          loadedCanonicalResultsKeyRef.current = evidenceKey;
          setCanonicalResults(results);
        })
        .catch(() => {
          if (generation !== requestGenerationRef.current) return;
          loadedCanonicalResultsKeyRef.current = evidenceKey;
          setCanonicalResults([]);
        }),
    ]).then(() => undefined).finally(() => {
      if (inFlightRefreshRef.current?.key === evidenceKey) {
        inFlightRefreshRef.current = null;
      }
    });

    inFlightRefreshRef.current = { key: evidenceKey, promise: refreshPromise };
    return refreshPromise;
  }, [evidenceKey, profileId, selectedLearnerId, workspace.requiresFamilyCreation, workspace.schemaMissing]);

  useEffect(() => {
    if (!evidenceKey) {
      ++requestGenerationRef.current;
      inFlightRefreshRef.current = null;
      loadedEvidenceKeyRef.current = "";
      loadedAssessmentKeyRef.current = "";
      loadedAttemptsKeyRef.current = "";
      loadedCanonicalResultsKeyRef.current = "";
      loadedOnDeckKeyRef.current = "";
      setEntries([]);
      setAssessmentStatuses([]);
      setAssessmentAttempts([]);
      setCanonicalResults([]);
      setOnDeckItems([]);
      setEntriesLoading(false);
      setEntriesRefreshing(false);
      setAssessmentLoading(false);
      setAttemptsLoading(false);
      return;
    }

    const refreshIfVisible = (force = false) => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void reloadLearnerData({ force });
    };
    const handleEvidenceChanged = (detail: { familyId: string; learnerId?: string | null }) => {
      if (!shouldRefreshCleanEvidenceForLearner(detail, profileId, selectedLearnerId)) return;
      refreshIfVisible(true);
    };
    const handlePageShow = () => refreshIfVisible(true);
    const handleVisibilityChange = () => refreshIfVisible(false);
    const handleFocus = () => refreshIfVisible(false);
    const unsubscribe = subscribeToCleanEvidenceChanges(handleEvidenceChanged);

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    void reloadLearnerData({ force: true });

    return () => {
      unsubscribe();
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [evidenceKey, pathname, profileId, reloadLearnerData, selectedLearnerId]);

  useEffect(() => {
    if (!onDeckKey || !profileId || workspace.requiresFamilyCreation || workspace.schemaMissing) {
      loadedOnDeckKeyRef.current = "";
      setOnDeckItems([]);
      setOnDeckError(null);
      return;
    }

    let cancelled = false;
    const requestOnDeckKey = onDeckKey;
    setOnDeckError(null);

    void listLearningQueueItems(profileId, selectedLearnerId)
      .then((nextItems) => {
        if (cancelled || requestOnDeckKey !== onDeckKey) return;
        loadedOnDeckKeyRef.current = onDeckKey;
        setOnDeckItems(nextItems);
      })
      .catch((error) => {
        if (cancelled || requestOnDeckKey !== onDeckKey) return;
        loadedOnDeckKeyRef.current = "";
        setOnDeckItems([]);
        setOnDeckError(normalizeCleanErrorMessage(error, "We could not load On Deck just now."));
      });

    return () => {
      cancelled = true;
    };
  }, [onDeckKey, profileId, selectedLearnerId, workspace.requiresFamilyCreation, workspace.schemaMissing]);

  const summary = useMemo(
    () => buildLearningIntelligenceSummary({
      evidenceEntries: visibleEntries,
      assessmentStatuses: visibleAssessmentStatuses,
      learnerYearLevel: selectedLearner?.yearLevel ?? null,
    }),
    [selectedLearner?.yearLevel, visibleAssessmentStatuses, visibleEntries],
  );
  const pathwayStepIndex = useMemo(
    () => buildUnifiedPathwayStepStateIndex({
      evidenceEntries: visibleEntries,
      assessmentStatuses: visibleAssessmentStatuses,
    }),
    [visibleAssessmentStatuses, visibleEntries],
  );
  const cycles = useMemo(()=>familyCycles(profileId,selectedLearnerId),[profileId,selectedLearnerId]);
  const studio = useMemo(()=>{
    const goals=new Map<string,Goal>();
    const samples:Sample[]=[];
    const used=new Set<string>();
    for(const step of summary.nextLearningSteps){
      goals.set(step.pathwayStepId,{id:step.pathwayStepId,subject:step.subjectTitle,strand:step.strandTitle,
        stage:step.stageTitle,title:step.stepTitle,description:step.stepDescription,reason:step.reason,
        judgement:pathwayStepIndex.get(step.pathwayStepId)?.assessmentConfidence,href:pathwayPath(selectedLearnerId,step)});
    }
    if(requestedGoal&&!goals.has(requestedGoal)){
      const step=getAllPathwaySteps().find(s=>s.id===requestedGoal);
      if(step)goals.set(step.id,{id:step.id,title:step.stepTitle,description:step.stepDescription,
        subject:step.subjectTitle,strand:step.strandTitle,stage:step.stageTitle,
        judgement:pathwayStepIndex.get(step.id)?.assessmentConfidence,reason:"You opened this curriculum step directly.",
        href:pathwayPath(selectedLearnerId,{subjectKey:step.subjectKey,strandKey:step.strandKey,stageKey:step.stageKey,pathwayStepId:step.id})});
    }
    for(const state of pathwayStepIndex.values()){
      const step=state.registryItem;
      const eligible=state.linkedEvidenceEntries.filter(entry=>individual(entry,profileId,selectedLearnerId));
      if(!eligible.length&&!state.assessmentConfidence)continue;
      if(!goals.has(step.id))goals.set(step.id,{id:step.id,title:step.stepTitle,description:step.stepDescription,
        subject:step.subjectTitle,strand:step.strandTitle,stage:step.stageTitle,judgement:state.assessmentConfidence,
        reason:eligible.length?"This step has linked portfolio work to revisit.":"This step has a saved assessment to revisit.",
        href:pathwayPath(selectedLearnerId,{subjectKey:step.subjectKey,strandKey:step.strandKey,stageKey:step.stageKey,pathwayStepId:step.id})});
      for(const entry of eligible){
        if(used.has(entry.id))continue;
        used.add(entry.id);
        samples.push({id:entry.id,date:entry.observedOn,title:entry.title||step.stepTitle,text:entry.whatHappened,
          goal:step.id,level:readHelp(step.id,entry.curriculumNodeIds),report:entry.includeInReport===true});
      }
    }
    return {goals:Array.from(goals.values()),samples};
  },[pathwayStepIndex,summary.nextLearningSteps,profileId,selectedLearnerId,requestedGoal]);
  const latestEntry = visibleEntries[0] ?? null;
  const latestJudgement = summary.progressJudgementObservations[0] ?? null;
  const readOnlyIntelligence = useMemo(
    () => projectMyLearnaReadOnlyIntelligence({
      results: visibleCanonicalResults,
      learnerDisplayName: selectedLearnerName,
    }),
    [selectedLearnerName, visibleCanonicalResults],
  );
  const currentLearningCandidates = useMemo(
    () => selectCurrentLearningCandidates({
      stepIndex: pathwayStepIndex,
      attempts: visibleAssessmentAttempts,
      fallbackPathwayStepIds: [
        ...pathwayPlacementIds,
        ...getDefaultCurrentPathwayStepIds(selectedLearner?.yearLevel),
        ...summary.nextLearningSteps.map((step) => step.pathwayStepId),
      ],
    }),
    [
      pathwayPlacementIds,
      pathwayStepIndex,
      selectedLearner?.yearLevel,
      summary.nextLearningSteps,
      visibleAssessmentAttempts,
    ],
  );
  const currentLearningSteps = currentLearningCandidates.map(candidateToNextStep);
  const whereWeAreSummaries = useMemo(
    () =>
      buildWhereWeAreSubjectSummaries({
        learnerId: selectedLearnerId,
        currentCandidates: currentLearningCandidates,
        evidenceEntries: visibleEntries,
        onDeckItems: visibleOnDeckItems,
        pathwayPathname: pathwaysPathBase,
      }),
    [
      currentLearningCandidates,
      selectedLearnerId,
      visibleEntries,
      visibleOnDeckItems,
      pathwaysPathBase,
    ],
  );
  useEffect(() => {
    if (!selectedLearnerId || !onDeckKey) return;
    if (entriesLoading || assessmentLoading || attemptsLoading) return;
    const hasOnDeck = whereWeAreSummaries.some((summary) => summary.onDeckCount > 0);
    const hasNextStep = whereWeAreSummaries.some((summary) => Boolean(summary.upNext));
    const trackKey = `${selectedLearnerId}:${onDeckKey}:${
      whereWeAreSummaries.map((summary) => `${summary.subjectKey}:${summary.workingOn?.id || "none"}:${summary.onDeckCount}`).join("|")
    }`;
    if (trackedWhereWeAreKeyRef.current === trackKey) return;
    trackedWhereWeAreKeyRef.current = trackKey;
    trackProductEvent("where_we_are_viewed", {
      subjectKey: whereWeAreSummaries[0]?.subjectKey ?? null,
      learnerCount: workspace.learners.length,
      hasOnDeck,
      hasNextStep,
      evidenceCount: Math.min(visibleEntries.length, 200),
    });
  }, [
    assessmentLoading,
    attemptsLoading,
    entriesLoading,
    selectedLearnerId,
    onDeckKey,
    visibleAssessmentAttempts,
    visibleAssessmentStatuses,
    visibleEntries,
    whereWeAreSummaries,
    workspace.learners.length,
  ]);
  // My Pathways can remain hidden from public navigation without hiding the
  // learner hub's existing canonical progress signals.
  const quickCaptureHref = buildLearnerContextHref("/my-capture?mode=quick", selectedLearnerId, {
    returnTo: learnerPath("/my-learna", selectedLearnerId),
  });
  const activeAreas = summary.allSubjectRows.filter((row) => row.isActiveLearningArea);
  const quietAreas = summary.allSubjectRows.filter((row) => !row.isActiveLearningArea);
  const reportReadyCount = visibleEntries.filter((entry) => entry.includeInReport).length;
  const hasRecentLearning = isRecent(latestEntry?.observedOn || latestEntry?.createdAt);
  const recordHealth = visibleEntries.length === 0
    ? { label: "Empty", copy: "Add a first observation, work sample or photo to begin the learning story." }
    : hasRecentLearning && reportReadyCount > 0
      ? { label: "Healthy", copy: "You have recent learning records and report-ready evidence." }
      : hasRecentLearning
        ? { label: "Building", copy: "Your learning record is taking shape." }
        : { label: "Attention", copy: "A recent note or photo would make this learning picture clearer." };

  const familyScope=JSON.stringify([workspace.currentUserId,profileId,workspace.learners.map(l=>l.id)]);
  const destination=jump?.scope===familyScope&&jump.learner===selectedLearnerId?jump:undefined;
  const handleLearnerChange = (learnerId: string, target?:Destination) => {
    setJump(old=>target?{...target,scope:familyScope,version:(old?.version??0)+1}:undefined);
    setSelectedLearnerId(learnerId);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("studio");params.delete("goal");params.delete("learnerId");
    if (learnerId) params.set("learner_id", learnerId);
    else params.delete("learner_id");
    router.replace(`/my-learna${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const handleDownloadCoverageRecord = useCallback(async () => {
    if (!workspace.profile || !selectedLearner) return;
    setCoverageSubmitting(true);
    setCoverageMessage(null);
    setCoverageError(null);
    try {
      const model = buildCurriculumCoveragePdfModel({
        profile: workspace.profile,
        learner: selectedLearner,
        entries: visibleEntries,
        assessmentStatuses: visibleAssessmentStatuses,
        generatedOn: new Date().toISOString().slice(0, 10),
      });
      downloadPdf(
        await generateCurriculumCoveragePdfBytes(model),
        buildCleanCoverageRecordPdfFilename(model.learnerName, new Date().getFullYear()),
      );
      setCoverageMessage(model.coverageSummary.hasLinkedEvidence ? "Coverage record downloaded." : CURRICULUM_COVERAGE_EMPTY_COPY);
    } catch (error) {
      setCoverageError(normalizeCleanErrorMessage(error, "Could not create the coverage record. Please try again."));
    } finally {
      setCoverageSubmitting(false);
    }
  }, [selectedLearner, visibleAssessmentStatuses, visibleEntries, workspace.profile]);

  if (workspace.loading) return <V2LoadingState title="Preparing My Learna" body="Your learner guidance is loading." />;
  if (workspace.schemaMissing) return <EmptyWorkspace title="My Learna needs a little setup" body={CLEAN_SCHEMA_NOT_INSTALLED_MESSAGE} />;
  if (!workspace.profile || workspace.requiresFamilyCreation) {
    return <EmptyWorkspace title="Set up your family workspace" body="My Learna turns saved learning into a useful family view once your family workspace is ready." href="/my-profile" label="Open My Profile" />;
  }
  if (!workspace.learners.length) {
    return <EmptyWorkspace title="Add a learner to begin" body="Add a learner before My Learna can show a personal learning story." href="/my-profile" label="Add a learner" />;
  }

  if(launch==="unavailable")return <EmptyWorkspace title="Learning link unavailable" body="Choose a learner and curriculum step from your family workspace." href="/my-learna" label="Choose learner" />;
  if(requested?.learner&&selectedLearnerId!==requested.learner)return <V2LoadingState title="Opening learner" body="Checking your learning records." />;
  return (
    <main aria-labelledby="my-learna-heading" data-my-learna-workspace="true" style={{ display: "grid", gap: 16, maxWidth: 1120, margin: "0 auto", minWidth: 0 }}>
      <style jsx global>{`
        [data-my-learna-workspace] { overflow-wrap: anywhere; }
        [data-my-learna-workspace] a:focus-visible,
        [data-my-learna-workspace] button:focus-visible,
        [data-my-learna-workspace] select:focus-visible { outline: 3px solid #8b5cf6; outline-offset: 3px; }
        @media (min-width: 820px) { .mylearna-guidance-top { grid-template-columns: minmax(0, 1.35fr) minmax(280px, 0.65fr) !important; } }
      `}</style>
      {workspace.error ? <div role="status" style={{ ...cardStyle, borderColor: "#fcd34d", background: "#fffbeb", color: "#92400e", padding: 14 }}>{workspace.error} The latest saved view is shown while the workspace refreshes.</div> : null}
      <section className="mylearna-guidance-top" style={{ ...cardStyle, display: "grid", gap: 18, gridTemplateColumns: "1fr", padding: "clamp(18px, 4vw, 30px)" }}>
        <div style={{ display: "grid", gap: 14, minWidth: 0 }}>
          <label style={{ display: "grid", gap: 6, maxWidth: 360 }}>
            <span style={{ color: "#64748b", fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>Learner</span>
            <select aria-label="Choose learner" value={selectedLearnerId} onChange={(event) => handleLearnerChange(event.target.value)} style={{ minHeight: 46, border: "1px solid #cbd5e1", borderRadius: 12, padding: "0 12px", background: "#ffffff", color: "#17204b", fontWeight: 700 }}>
              {workspace.learners.map((learner) => <option key={learner.id} value={learner.id}>{learnerDisplayName(learner)}</option>)}
            </select>
          </label>
          <div>
            <p style={{ margin: 0, color: "#6c4df6", fontSize: 12, fontWeight: 850, letterSpacing: "0.08em", textTransform: "uppercase" }}>My Learna</p>
            <h1 className="family-page-title" id="my-learna-heading" style={{ margin: "6px 0 0", color: "#17204b", }}>What we currently know about {selectedLearnerName}&apos;s learning</h1>
            <p style={{ ...quietTextStyle, margin: "12px 0 0", fontSize: 16 }}>Understand what the evidence suggests, what the family has seen in everyday learning, what remains unknown and what to do next.</p>
          </div>
        </div>
        <aside style={{ borderRadius: 18, padding: 18, background: "#f5f3ff", border: "1px solid #ddd6fe", display: "grid", gap: 10, alignContent: "start" }}>
          <strong style={{ color: "#17204b", fontSize: 16 }}>Assessment and everyday learning evidence</strong>
          <p style={{ ...quietTextStyle, margin: 0 }}>Checks can support a structured learning view. Observations, photos and work samples show authentic everyday learning without changing that view automatically.</p>
          <span style={{ color: "#6c4df6", fontSize: 13, fontWeight: 800 }}>{entriesLoading ? "Refreshing recent records" : `${visibleEntries.length} learning records · ${summary.progressJudgementObservations.length} progress judgements`}</span>
        </aside>
      </section>
      {profileId&&workspace.currentUserId&&!workspace.error&&!workspace.loading&&<FamilyWeek
        initialOpen={requested?.view==="week"} key={familyScope}
        people={workspace.learners.filter(l=>l.familyId===profileId).map(l=>({id:l.id,name:learnerDisplayName(l)}))}
        load={id=>loadWeek(profileId,id)}
        open={target=>handleLearnerChange(target.learner,target)}/>}
      <section aria-label="Learning intelligence loop" style={{ ...cardStyle, display: "grid", gap: 10 }}>
        <p style={{ margin: 0, color: "#64748b", fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>The learning story</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 130px), 1fr))", gap: 8 }}>
          {LEARNING_INTELLIGENCE_LOOP.map((label) => <span key={label} style={{ padding: "9px 10px", borderRadius: 12, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#334155", textAlign: "center", fontSize: 13, fontWeight: 800 }}>{label}</span>)}
        </div>
      </section>
      {selectedLearner&&evidenceKey&&!workspace.error&&!entriesError&&!assessmentError&&!entriesLoading&&!assessmentLoading&&
        loadedEvidenceKeyRef.current===evidenceKey&&loadedAssessmentKeyRef.current===evidenceKey&&
        <Studio cycles={cycles} learnerId={selectedLearnerId} initialView={requested?.view} destination={destination??linkedGoal} key={JSON.stringify([workspace.currentUserId,evidenceKey,destination?.version,requested?.view,requestedGoal])} name={selectedLearnerName} {...studio} save={async note=>{
          const step=pathwayStepIndex.get(note.goal)?.registryItem ?? getAllPathwaySteps().find(item=>item.id===note.goal);
          if(!step||selectedLearner.familyId!==profileId||!studio.goals.some(g=>g.id===step.id))throw Error();
          const context=buildPathwayCaptureContext({subjectKey:step.subjectKey,subjectLabel:step.subjectTitle,
            pathwayKey:step.strandKey,pathwayLabel:step.strandTitle,stageKey:step.stageKey,stageLabel:step.stageTitle,
            pathwayStepId:step.id,stepKey:step.stepKey,stepTitle:step.stepTitle,stepMeaning:step.stepDescription});
          if(!context)throw Error();
          const {saveUnifiedLearningCapture}=await import("@/lib/clean/evidence/unifiedCapture");
          const result=await saveUnifiedLearningCapture({familyId:profileId,learnerId:selectedLearnerId,
            learnerContext:{familyId:profileId,selectedLearnerId,sourceLearnerId:selectedLearnerId,sourceFamilyId:profileId,sourceType:"my-pathways",sourceId:step.id},
            availableLearners:workspace.learners,activityDate:note.date,title:step.stepTitle,whatHappened:note.text,
            learningArea:step.subjectTitle,subjectKey:step.subjectKey,strandKey:step.strandKey,stageKey:step.stageKey,
            pathwayStepId:step.id,stepKey:step.stepKey,stepTitle:step.stepTitle,sourceType:"my-pathways",
            curriculumNodeIds:encodePathwayContextNodeIds(helpNodes(step.id,note.level),context),includeInPortfolio:true,includeInReport:note.report});
          if(result.entry.learnerId!==selectedLearnerId||result.entry.familyId!==profileId)throw Error();
          if(loadedEvidenceKeyRef.current===evidenceKey)void reloadLearnerData({force:true});
        }}/>}
      <WhereWeAreSection
        learnerName={selectedLearnerName}
        summaries={whereWeAreSummaries}
        pathwaysHref={learnerPath(pathwaysPathBase, selectedLearnerId)}
        onDeckHref={learnerPath("/my-day", selectedLearnerId)}
        userId={null}
      />
      {onDeckError ? (
        <div role="status" style={{ ...cardStyle, borderColor: "#fca5a5", background: "#fef2f2", color: "#991b1b" }}>
          {onDeckError}
        </div>
      ) : null}
      <section aria-labelledby="current-learning-heading" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gap: 5, padding: "4px 2px" }}>
          <p style={{ margin: 0, color: "#6c4df6", fontSize: 12, fontWeight: 850, letterSpacing: "0.08em", textTransform: "uppercase" }}>Current learning</p>
          <h2 className="family-section-heading" id="current-learning-heading" style={{ margin: 0, color: "#17204b", }}>What {selectedLearnerName} is working on</h2>
          <p style={{ ...quietTextStyle, margin: 0 }}>Assessment checks and family confirmation provide the current learning view. Everyday learning records add context without changing the judgement automatically.</p>
          <p style={{ ...quietTextStyle, margin: 0, fontSize: 13 }}>The trusted assessment view is starting with Maths Starting Point — Number &amp; Operations. Other areas show family-confirmed pathways and saved learning evidence without claiming equivalent assessment coverage.</p>
        </div>
        {currentLearningSteps.length ? currentLearningSteps.map((step) => <CurrentLearningCard key={step.pathwayStepId} step={step} stepIndex={pathwayStepIndex} attempts={visibleAssessmentAttempts} learnerId={selectedLearnerId} familyId={profileId} onProgressSaved={() => void reloadLearnerData({ force: true })} />) : <section style={cardStyle}>
          <h3 style={{ margin: 0, color: "#17204b", fontSize: 20 }}>Start building {selectedLearnerName}&apos;s learning story</h3>
          <p style={{ ...quietTextStyle, margin: "10px 0 0" }}>Add a learning record and MyLearna will bring together evidence, progress and next steps here.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}><Link href={quickCaptureHref} style={primaryActionStyle}>Add learning</Link><Link href={learnerPath("/my-day", selectedLearnerId)} style={secondaryActionStyle}>Open My Day</Link></div>
        </section>}
        {attemptsLoading ? <p role="status" style={{ ...quietTextStyle, margin: 0, fontSize: 13 }}>Loading completed checks...</p> : null}
      </section>
      {readOnlyIntelligence.currentProfile || latestJudgement ? <section style={{ ...cardStyle, display: "grid", gap: 10 }}>
        <h2 className="family-section-heading" style={{ margin: 0, color: "#17204b", }}>Why MyLearna thinks that</h2>
        {readOnlyIntelligence.currentProfile ? <>
          <p style={{ ...quietTextStyle, margin: 0 }}>The latest Number &amp; Operations check is interpreted across five separate learning areas. Each view below comes from the accepted assessment evidence for that area.</p>
          <div role="list" aria-label="Assessment evidence explanations" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 10 }}>
            {readOnlyIntelligence.currentProfile.areas.map((area) => <article role="listitem" key={area.continuumId} style={{ border: "1px solid #e2e8f0", borderRadius: 14, padding: 12, display: "grid", gap: 5 }}>
              <strong style={{ color: "#17204b" }}>{area.areaName}</strong>
              <span style={{ color: "#6c4df6", fontSize: 13, fontWeight: 800 }}>{area.statusLabel}</span>
              <span style={{ ...quietTextStyle, fontSize: 13 }}>{area.evidence.whyStatement}</span>
            </article>)}
          </div>
        </> : latestJudgement ? <><p style={{ ...quietTextStyle, margin: 0 }}>Your latest saved judgement is <strong style={{ color: "#17204b" }}>{latestJudgement.judgement}</strong>.</p><p style={{ ...quietTextStyle, margin: 0, fontSize: 13 }}>{dateLabel(latestJudgement.dateValue)}{latestJudgement.subjectTitle ? ` · ${latestJudgement.subjectTitle}` : ""}{latestJudgement.stepTitle ? ` · ${latestJudgement.stepTitle}` : ""}</p><Link href={latestJudgement.sourceType === "evidence" ? `${learnerPath("/my-portfolio", selectedLearnerId)}&latestEvidenceId=${encodeURIComponent(latestJudgement.sourceId)}` : pathwayPath(selectedLearnerId, currentLearningSteps[0] ?? null)} style={{ ...secondaryActionStyle, width: "fit-content", minHeight: 44 }}>View the underlying record</Link></> : null}
      </section> : null}
      <section style={{ ...cardStyle, display: "grid", gap: 8, borderColor: recordHealth.label === "Attention" ? "#fcd34d" : "#e7eaf2" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}><strong style={{ color: "#17204b", fontSize: 17 }}>Everyday learning evidence</strong><span style={{ color: "#64748b", fontSize: 13, fontWeight: 800 }}>{recordHealth.label}</span></div>
        <p style={{ ...quietTextStyle, margin: 0 }}>{recordHealth.copy}</p>
        {entriesError ? <div role="alert" style={{ color: "#b91c1c", fontSize: 13 }}>{entriesError}</div> : null}
        {assessmentError ? <div role="alert" style={{ color: "#b91c1c", fontSize: 13 }}>{assessmentError}</div> : null}
        {entriesError || assessmentError ? <button type="button" onClick={() => void reloadLearnerData({ force: true })} style={{ ...secondaryActionStyle, width: "fit-content", minHeight: 44 }}>Try again</button> : null}
      </section>
      {readOnlyIntelligence.comparison ? <Disclosure id="progress-and-judgements" title="Since the last check" description={readOnlyIntelligence.comparison.explanation}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10 }}>
          {readOnlyIntelligence.comparison.areas.map((area) => <article key={area.continuumId} style={{ border: "1px solid #e2e8f0", borderRadius: 14, padding: 12, display: "grid", gap: 6 }}>
            <strong style={{ color: "#17204b" }}>{area.areaName}</strong>
            <span style={{ ...quietTextStyle, fontSize: 13 }}>{area.previous.statusLabel} → {area.current.statusLabel}</span>
            <span style={{ color: "#17204b", fontSize: 13, lineHeight: 1.55 }}>{area.whatChanged}</span>
            <span style={{ ...quietTextStyle, fontSize: 12 }}>{area.evidenceChange.explanation}</span>
          </article>)}
        </div>
        <p style={{ ...quietTextStyle, margin: 0, fontSize: 13 }}>{readOnlyIntelligence.comparison.evidenceNote}</p>
      </Disclosure> : null}
      <Disclosure id="recent-records" title="Everyday learning evidence" description="Saved observations, photos and work samples remain distinct from assessment judgements. Portfolio holds the full record.">
        {entriesLoading ? <p role="status" style={{ ...quietTextStyle, margin: 0 }}>Loading recent records...</p> : null}
        {entriesRefreshing ? <p role="status" style={{ ...quietTextStyle, margin: 0 }}>Refreshing recent records...</p> : null}
        {visibleEntries.length ? visibleEntries.slice(0, 4).map((entry) => <Link key={entry.id} href={`${learnerPath("/my-portfolio", selectedLearnerId)}&latestEvidenceId=${encodeURIComponent(entry.id)}`} style={{ display: "grid", gap: 4, padding: "12px 0", borderTop: "1px solid #e7eaf2", color: "#17204b", textDecoration: "none" }}><strong>{evidenceTitle(entry)}</strong><span style={{ ...quietTextStyle, fontSize: 13 }}>{dateLabel(entry.observedOn)}{entry.learningArea ? ` · ${entry.learningArea}` : ""}</span></Link>) : <p style={{ ...quietTextStyle, margin: 0 }}>No saved learning records yet.</p>}
        <Link href={learnerPath("/my-portfolio", selectedLearnerId)} style={{ ...secondaryActionStyle, width: "fit-content", minHeight: 44 }}>View Portfolio</Link>
      </Disclosure>
      <Disclosure id="learning-areas" title="What remains unknown" description="Areas without recent evidence remain open questions, not failures.">
        <div style={{ display: "grid", gap: 10 }}><strong style={{ color: "#17204b" }}>Active recently</strong>{activeAreas.length ? activeAreas.map((area) => <div key={area.key} style={{ padding: 12, borderRadius: 12, background: "#f8fbff", color: "#334155" }}>{area.title}<span style={{ display: "block", color: "#64748b", fontSize: 13 }}>{area.latestActivityLabel}</span></div>) : <p style={{ ...quietTextStyle, margin: 0 }}>No learning area has recent saved activity yet.</p>}</div>
        <div style={{ display: "grid", gap: 10 }}><strong style={{ color: "#17204b" }}>Quiet for now</strong><p style={{ ...quietTextStyle, margin: 0 }}>Quiet areas are not treated as missing. They simply have no recent plan or evidence.</p>{quietAreas.length ? <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{quietAreas.slice(0, 8).map((area) => <span key={area.key} style={{ padding: "8px 10px", borderRadius: 999, background: "#f8fafc", border: "1px solid #e2e8f0", color: "#64748b", fontSize: 13 }}>{area.title}</span>)}</div> : null}</div>
      </Disclosure>
      <section aria-label="Supporting tools" style={{ ...cardStyle, display: "grid", gap: 12 }}>
        <p style={{ margin: 0, color: "#64748b", fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>Supporting tools</p>
        <p style={{ ...quietTextStyle, margin: 0 }}>Plan the day, capture authentic learning and keep proof for Portfolio and reports.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href={quickCaptureHref} style={primaryActionStyle}>Add learning evidence</Link>
          <Link href={learnerPath("/my-day", selectedLearnerId)} style={secondaryActionStyle}>Open My Day</Link>
          <Link href={learnerPath("/my-portfolio", selectedLearnerId)} style={secondaryActionStyle}>View Portfolio</Link>
          <Link href={learnerPath("/my-reports", selectedLearnerId)} style={secondaryActionStyle}>View Reports</Link>
        </div>
      </section>
      <Disclosure id="reports-and-records" title="Reporting and proof" description="Portfolio and report ingredients accumulating from the learning evidence already collected.">
        <div style={{ display: "grid", gap: 10, color: "#334155" }}><p style={{ margin: 0 }}>{reportReadyCount} {reportReadyCount === 1 ? "record is" : "records are"} selected for reports.</p><p style={{ margin: 0 }}>{summary.reportingReadiness.representedAreaCount} learning areas represented · {summary.progressJudgementObservations.length} progress judgements available.</p><div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><Link href={learnerPath("/my-reports", selectedLearnerId)} style={{ ...secondaryActionStyle, minHeight: 44 }}>Open My Reports</Link><button type="button" onClick={() => void handleDownloadCoverageRecord()} disabled={coverageSubmitting} style={{ ...secondaryActionStyle, minHeight: 44, cursor: coverageSubmitting ? "wait" : "pointer" }}>{coverageSubmitting ? "Preparing record..." : "Download coverage record"}</button></div>{coverageMessage ? <div role="status" style={{ color: "#166534", fontSize: 13 }}>{coverageMessage}</div> : null}{coverageError ? <div role="alert" style={{ color: "#b91c1c", fontSize: 13 }}>{coverageError}</div> : null}</div>
      </Disclosure>
    </main>
  );
}
