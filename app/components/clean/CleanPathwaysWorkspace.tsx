"use client";
import StudioLink from "./learning-studio/StudioLink";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuthUser } from "@/app/components/AuthUserProvider";
import { useCleanFamilyWorkspace } from "@/app/components/clean/CleanFamilyWorkspaceProvider";
import CleanFirstRunSetupGate from "@/app/components/clean/setup/CleanFirstRunSetupGate";
import { CleanFeedbackPrompt } from "@/app/components/clean/CleanPersonalisationCards";
import CleanPathwayStepActionRow from "@/app/components/clean/CleanPathwayStepActionRow";
import CleanPathwayProgressConfirmation from "@/app/components/clean/CleanPathwayProgressConfirmation";
import { listCleanAssessmentSkillStatuses } from "@/lib/clean/assessments/client";
import { listAssessmentAttemptsForLearner } from "@/lib/clean/assessments/attemptClient";
import type { CleanAssessmentAttempt } from "@/lib/clean/assessments/attemptTypes";
import { getStepAssessmentForPathwayStep } from "@/lib/clean/assessments/stepAssessmentRegistry";
import { getStepPracticeForPathwayStep } from "@/lib/clean/practice/stepPracticeRegistry";
import {
  getNumberPathwayRevealGroups,
  type NumberAutoCheckStatus,
  type NumberPathwayEvidenceStatusOverride,
  type NumberPathwayRevealGroups,
  type NumberPathwayRevealStep,
} from "@/lib/clean/assessments/numberPathwayAssessmentAlignment";
import { getRegionalStageLabel } from "@/lib/clean/regionalStageLabels";
import { listCleanEvidenceEntries } from "@/lib/clean/evidence/client";
import type { CleanAssessmentStageKey } from "@/lib/clean/assessments/types";
import {
  buildPathwayCaptureSearchParams,
} from "@/lib/clean/evidence/curriculumContext";
import type { Learner } from "@/lib/clean/learners/types";
import {
  type PathwayProgressStatus,
  inferPathwayStageFromYearLevel,
  tryInferPathwayStageFromYearLevel,
} from "@/lib/clean/pathways/mathematicsNumberPrototype";
import {
  DETAILED_SUBJECT_CONFIGS,
  NUMBER_AND_PLACE_VALUE_STRAND_KEY,
} from "@/lib/clean/pathways/detailedSubjectConfigs";
import {
  buildPathwayRegistryStepKey,
  getAllPathwaySteps,
  getDefaultPathwayStepIdForWorkspace,
  type PathwayStepRegistryItem,
} from "@/lib/clean/pathways/pathwayStepRegistry";
import {
  appendPathwayCaptureReturnTo,
  buildPathwayStepReturnHref,
} from "@/lib/clean/pathways/pathwayNavigationContext";
import { buildPathwayCalendarHandoffHref } from "@/lib/clean/pathways/pathwayCalendarHandoff";
import { CUSTOMER_PATHWAY_ASSESSMENT_AVAILABLE } from "@/lib/clean/pathways/pathwayCustomerActionAvailability";
import { canAccessAssessmentLab } from "@/lib/clean/assessments/assessmentPermissions";
import {
  getPathwaySubjectAvailabilityOptions,
  isCustomerPathwaySubjectActive,
} from "@/lib/clean/pathways/pathwaySubjectAvailability";
import { shouldShowPathwaysSetupGuidance } from "@/lib/clean/pathways/pathwaySetupGuidanceVisibility";
import { getPathwayResourceForPathwayStep } from "@/lib/clean/resources/pathwayResources";
import {
  pathwayResourceLabel,
  type WorksheetStepContext,
} from "@/lib/clean/resources/worksheetResources";
import { supabase } from "@/lib/supabaseClient";
import type { CleanEvidenceEntry } from "@/lib/clean/evidence/types";

function getWorksheetResourceForPathwayStep(context: WorksheetStepContext) {
  return getPathwayResourceForPathwayStep(context);
}
import {
  buildUnifiedPathwayStepStateIndex,
  getUnifiedPathwayStepEvidenceCount,
  getUnifiedPathwayStepState,
  isUnifiedPathwayStepComplete,
  resolveCanonicalPathwayStepIdFromParts,
  type UnifiedPathwayStepStateIndex,
} from "@/lib/clean/pathways/pathwayStepState";
import {
  buildExplainableProgressStory,
  type ExplainableProgressNextAction,
} from "@/lib/clean/pathways/explainableProgressStory";
import {
  toParentProgressStatus,
  type ParentProgressStatus,
} from "@/lib/clean/pathways/parentProgress";
import { trackPathwayAnalyticsEvent } from "@/lib/clean/pathways/pathwayAnalytics";
import {
  DEFAULT_PATHWAY_SUBJECT_KEY,
  PATHWAY_SUBJECTS,
  type PathwaySubjectKey,
} from "@/lib/clean/pathways/pathwaySubjects";
import {
  addPathwayStepToLearningQueue,
  hasLearningQueueItemForStep,
  listLearningQueueItems,
  removeLearningQueueItem,
} from "@/lib/clean/onDeck/client";
import type { LearningQueueItem } from "@/lib/clean/onDeck/learningQueue";
import {
  readPathwayPlacement,
  savePathwayPlacement,
  type PathwayPlacementMethod,
} from "@/lib/clean/pathways/pathwayPlacement";
import type {
  MathematicsDetailedStrandStage,
  MathematicsDetailedStrandStep,
  MathematicsDetailedStrandWorkspace,
} from "@/lib/clean/pathways/mathematicsDetailedStrands";
import type { SubjectStrandCard } from "@/lib/clean/pathways/subjectPathwayTypes";

const shellStyle: React.CSSProperties = {
  minHeight: "auto",
  background: "transparent",
  padding: 0,
  boxSizing: "border-box",
};

const wrapStyle: React.CSSProperties = {
  maxWidth: 1240,
  margin: "0 auto",
  display: "grid",
  gap: 18,
};

const cardStyle: React.CSSProperties = {
  border: "1px solid #E7EAF2",
  borderRadius: 20,
  background: "#ffffff",
  padding: "clamp(16px, 3vw, 24px)",
  boxShadow: "0 8px 24px rgba(23,32,75,0.06)",
};

const helperCardStyle: React.CSSProperties = {
  border: "1px solid #E7EAF2",
  borderRadius: 16,
  background: "#F2EDFF",
  padding: 14,
  display: "grid",
  gap: 8,
};

const curriculumChipStyle: React.CSSProperties = {
  border: "1px solid #E7EAF2",
  borderRadius: 999,
  background: "#ffffff",
  color: "#17204B",
  padding: "7px 11px",
  fontSize: 13,
  fontWeight: 600,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
};

const EMPTY_STRAND_CARD: SubjectStrandCard = {
  key: "selected-strand",
  title: "Selected strand",
  description: "Choose a strand to open the detailed pathway workspace.",
  whyItMatters: "Detailed strand guidance will appear here when a populated strand is selected.",
  status: "coming-later",
};

const PATHWAY_SUBJECT_OPTIONS = getPathwaySubjectAvailabilityOptions(
  PATHWAY_SUBJECTS,
  DETAILED_SUBJECT_CONFIGS,
);

const LIVE_PATHWAY_SUBJECTS = PATHWAY_SUBJECT_OPTIONS.filter(
  (option) => option.selectable,
).map((option) => option.subject);

const IN_DEVELOPMENT_PATHWAY_SUBJECT_OPTIONS = PATHWAY_SUBJECT_OPTIONS.filter(
  (option) => !option.selectable,
);

const MATHS_STARTING_POINT_STRANDS = new Set([
  "number-and-place-value",
  "operations-and-calculation",
  "financial-and-real-world-mathematics",
]);

const MATHS_STARTING_POINT_FOCUSED_AREAS: Record<
  string,
  Array<{
    area:
      | "number-place-value"
      | "counting-processes"
      | "additive-strategies"
      | "multiplicative-strategies"
      | "understanding-money";
    label: string;
  }>
> = {
  "number-and-place-value": [
    {
      area: "number-place-value",
      label: "Check Number & place value",
    },
    {
      area: "counting-processes",
      label: "Check Counting",
    },
  ],
  "operations-and-calculation": [
    {
      area: "additive-strategies",
      label: "Check addition & subtraction",
    },
    {
      area: "multiplicative-strategies",
      label: "Check multiplication & division",
    },
  ],
  "financial-and-real-world-mathematics": [
    {
      area: "understanding-money",
      label: "Check Money",
    },
  ],
};

const PATHWAYS_UI_STORAGE_KEY = "mylearna:clean-pathways-ui:v2";
const PATHWAYS_INTERACTION_STORAGE_KEY = "mylearna:clean-pathways-interaction:v1";
const PATHWAYS_MANUAL_COMPLETION_STORAGE_KEY =
  "mylearna:clean-pathways-manual-completion:v1";

type PathwayWorksheetFilter = "all" | "with" | "missing";
type PathwayDensityMode = "compact" | "full";

type PersistedPathwaysUiState = {
  selectedLearnerId?: string;
  selectedSubjectKey?: PathwaySubjectKey;
  selectedStrandKeyBySubject?: Partial<Record<PathwaySubjectKey, string>>;
  hasExplicitStrandSelection?: boolean;
  strandSelectorExpanded?: boolean;
  activeStageKeyByStrand?: Record<string, string>;
  expandedStepId?: string | null;
  worksheetFilter?: PathwayWorksheetFilter;
  densityMode?: PathwayDensityMode;
  scrollY?: number;
};

type ManualPathwayCompletionRecord = {
  completed: boolean;
  completedAt?: string;
};

type ManualPathwayCompletionMap = Record<string, ManualPathwayCompletionRecord>;

type PathwayThumbnailVisibility = "hidden" | "staff" | "internalPreview" | "draft" | "published";

type PathwayThumbnailCandidate = {
  src?: string;
  url?: string;
  alt?: string;
  label?: string;
  visibility?: PathwayThumbnailVisibility;
  imageVisibility?: PathwayThumbnailVisibility;
  imagePublished?: boolean;
};

function readPersistedPathwaysUiState(): PersistedPathwaysUiState {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(PATHWAYS_UI_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writePersistedPathwaysUiState(nextState: PersistedPathwaysUiState) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(PATHWAYS_UI_STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // Persistence is a convenience layer only.
  }
}

function readManualPathwayCompletions(): ManualPathwayCompletionMap {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(PATHWAYS_MANUAL_COMPLETION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as ManualPathwayCompletionMap)
      : {};
  } catch {
    return {};
  }
}

function writeManualPathwayCompletions(nextState: ManualPathwayCompletionMap) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      PATHWAYS_MANUAL_COMPLETION_STORAGE_KEY,
      JSON.stringify(nextState),
    );
  } catch {
    // Manual completion remains a local convenience until backend sync is wired.
  }
}

function buildManualPathwayCompletionKey(learnerId: string, pathwayStepId: string) {
  return `${learnerId || "learner"}::${pathwayStepId || "step"}`;
}

function canViewDraftPathwayImages(viewer: { isStaffPreview?: boolean } | null) {
  return Boolean(viewer?.isStaffPreview);
}

function getVisiblePathwayThumbnail(
  resource: unknown,
  viewer: { isStaffPreview?: boolean } | null,
): { src: string; alt: string; label?: string; staffOnly: boolean } | null {
  const candidate =
    resource && typeof resource === "object"
      ? ((resource as { thumbnail?: PathwayThumbnailCandidate; image?: PathwayThumbnailCandidate })
          .thumbnail ||
          (resource as { image?: PathwayThumbnailCandidate }).image)
      : null;
  if (!candidate) return null;

  const visibility = candidate.visibility || candidate.imageVisibility;
  const src = candidate.src || candidate.url || "";
  if (!src) return null;

  const isPublished = candidate.imagePublished === true || visibility === "published";
  if (isPublished) {
    return {
      src,
      alt: candidate.alt || candidate.label || "Pathway resource preview",
      label: candidate.label,
      staffOnly: false,
    };
  }

  if (canViewDraftPathwayImages(viewer)) {
    return {
      src,
      alt: candidate.alt || candidate.label || "Internal pathway resource preview",
      label:
        visibility === "hidden"
          ? "Hidden from customers"
          : visibility === "internalPreview"
            ? "Internal preview"
            : "Draft image",
      staffOnly: true,
    };
  }

  return null;
}

const buttonStyle: React.CSSProperties = {
  border: "1px solid #6C4DF6",
  background: "#6C4DF6",
  color: "#ffffff",
  borderRadius: 14,
  padding: "10px 14px",
  fontSize: 14,
  fontWeight: 700,
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  minHeight: 44,
};

const secondaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  border: "1px solid #E7EAF2",
  background: "#ffffff",
  color: "#17204B",
};

const eyebrowStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: "0.04em",
  color: "#6C4DF6",
  textTransform: "uppercase",
};

const statusMeta: Record<
  PathwayProgressStatus,
  { fill: string; border: string; text: string; dot: string; helper: string }
> = {
  "Not started": {
    fill: "#f8fafc",
    border: "#e2e8f0",
    text: "#64748b",
    dot: "#94a3b8",
    helper: "A useful next step is still ahead in this pathway.",
  },
  Practising: {
    fill: "#fff7ed",
    border: "#fed7aa",
    text: "#c2410c",
    dot: "#f97316",
    helper: "This step is active in the pathway.",
  },
  "Evidence started": {
    fill: "#eff6ff",
    border: "#bfdbfe",
    text: "#1d4ed8",
    dot: "#3b82f6",
    helper: "Some learning evidence could begin to build here.",
  },
  "Ready to assess": {
    fill: "#f5f3ff",
    border: "#ddd6fe",
    text: "#6d28d9",
    dot: "#8b5cf6",
    helper: "This step looks ready for more evidence or completion.",
  },
  Secure: {
    fill: "#ecfdf5",
    border: "#bbf7d0",
    text: "#166534",
    dot: "#22c55e",
    helper: "Confidence looks more settled at this step.",
  },
};

function getCustomerPathwayStatusLabel(status: string) {
  return toParentProgressStatus(status) || "Not checked yet";
}

const worksheetEvidenceProgressMeta: Record<
  string,
  { fill: string; border: string; text: string; dot: string; helper: string }
> = {
  "needs support": {
    fill: "#fff1f2",
    border: "#fecdd3",
    text: "#be123c",
    dot: "#fb7185",
    helper: "Completed worksheet work recorded. This step still needs support.",
  },
  "working towards": {
    fill: "#fff7ed",
    border: "#fed7aa",
    text: "#c2410c",
    dot: "#fb923c",
    helper: "Completed worksheet work recorded. This step is developing.",
  },
  consolidating: {
    fill: "#fffbeb",
    border: "#fde68a",
    text: "#92400e",
    dot: "#f59e0b",
    helper: "Completed worksheet work recorded. This step is close to secure.",
  },
  developing: {
    fill: "#fff7ed",
    border: "#fed7aa",
    text: "#c2410c",
    dot: "#fb923c",
    helper: "Completed worksheet work recorded. This step is developing.",
  },
  secure: {
    fill: "#ecfdf5",
    border: "#bbf7d0",
    text: "#166534",
    dot: "#22c55e",
    helper: "Completed worksheet work recorded. This step is secure.",
  },
  "goal achieved": {
    fill: "#ecfdf5",
    border: "#bbf7d0",
    text: "#166534",
    dot: "#22c55e",
    helper: "Completed worksheet work recorded. This step is achieved.",
  },
  "goal achieved + extension": {
    fill: "#ecfdf5",
    border: "#bbf7d0",
    text: "#166534",
    dot: "#22c55e",
    helper: "Completed worksheet work recorded with extension.",
  },
};

type StageSummaryCounts = {
  steps: number;
  secure: number;
  evidenceLinked: number;
  readyToAssess: number;
  evidenceStarted: number;
  practising: number;
  notStarted: number;
};

const parentProgressChipMeta: Record<
  ParentProgressStatus,
  { fill: string; border: string; text: string; dot: string }
> = {
  "Not checked yet": { fill: "#F8FAFC", border: "#E2E8F0", text: "#64748B", dot: "#94A3B8" },
  "Needs support": { fill: "#FFF1F2", border: "#FECDD3", text: "#BE123C", dot: "#FB7185" },
  Developing: { fill: "#FFF7ED", border: "#FED7AA", text: "#C2410C", dot: "#FB923C" },
  Consolidating: { fill: "#FFFBEB", border: "#FDE68A", text: "#92400E", dot: "#F59E0B" },
  Secure: { fill: "#ECFDF5", border: "#BBF7D0", text: "#166534", dot: "#22C55E" },
};

function getLearnerLabel(learner: Learner | null) {
  if (!learner) return "No learner selected";
  return learner.preferredName || learner.firstName;
}

function formatMissingSetupItems(items: string[]) {
  if (items.length <= 1) return items[0] || "your setup";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function getWorksheetEvidenceProgressLabel(entry: CleanEvidenceEntry | null | undefined) {
  const text = `${entry?.whatHappened || ""}\n${entry?.reflection || ""}`;
  const match = text.match(/Progress level:\s*([^\n.]+)/i);
  return match?.[1]?.trim() || null;
}

function getWorksheetEvidenceProgressMeta(entry: CleanEvidenceEntry | null | undefined) {
  const label = getWorksheetEvidenceProgressLabel(entry);
  if (!label) return null;
  const presentationStatus = toParentProgressStatus(label, "evidence");
  const meta = worksheetEvidenceProgressMeta[label.toLowerCase()] ?? null;
  return presentationStatus && meta ? { ...meta, label: presentationStatus } : null;
}

function getNumberAutoCheckStatusFromEvidence(
  progress: PathwayProgressStatus | null | undefined,
  progressLabel: string | null | undefined,
): NumberAutoCheckStatus | null {
  const normalizedLabel = String(progressLabel ?? "").trim().toLowerCase();

  if (normalizedLabel === "needs support") {
    return "Needs support";
  }

  if (normalizedLabel === "working towards") {
    return "Developing";
  }

  if (normalizedLabel === "consolidating") {
    return "Consolidating";
  }

  if (normalizedLabel === "goal achieved" || normalizedLabel === "goal achieved + extension") {
    return "Secure";
  }

  if (progress === "Secure") {
    return "Secure";
  }

  if (progress === "Evidence started" || progress === "Practising") {
    return "Developing";
  }

  return null;
}

function formatWorksheetEvidenceDate(entry: CleanEvidenceEntry | null | undefined) {
  const value = entry?.observedOn || entry?.createdAt || "";
  if (!value) return null;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 10) || null;

  return parsed.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function getPathwayInteractionKey(
  learnerId: string,
  subjectKey: PathwaySubjectKey,
  strandKey: string,
) {
  return [learnerId, subjectKey, strandKey].map((value) => String(value ?? "").trim()).join("::");
}

function writePathwayInteractionStarted(
  learnerId: string,
  subjectKey: PathwaySubjectKey,
  strandKey: string,
) {
  if (typeof window === "undefined") return;
  const key = getPathwayInteractionKey(learnerId, subjectKey, strandKey);
  if (!key.replace(/:/g, "")) return;

  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(PATHWAYS_INTERACTION_STORAGE_KEY) || "{}",
    );
    window.localStorage.setItem(
      PATHWAYS_INTERACTION_STORAGE_KEY,
      JSON.stringify({
        ...(parsed && typeof parsed === "object" ? parsed : {}),
        [key]: new Date().toISOString(),
      }),
    );
  } catch {
    window.localStorage.setItem(
      PATHWAYS_INTERACTION_STORAGE_KEY,
      JSON.stringify({ [key]: new Date().toISOString() }),
    );
  }
}

function supportsExactStepPathwayContext(subjectKey: string, strandKey: string) {
  return (
    subjectKey === "mathematics" &&
      (strandKey === NUMBER_AND_PLACE_VALUE_STRAND_KEY ||
        strandKey === "operations-and-calculation" ||
        strandKey === "fractions-decimals-percentages" ||
        strandKey === "ratio-and-proportional-reasoning" ||
        strandKey === "algebra-patterns-and-functions" ||
        strandKey === "measurement" ||
        strandKey === "geometry-and-spatial-reasoning" ||
        strandKey === "statistics-and-data" ||
        strandKey === "probability-and-chance" ||
        strandKey === "financial-and-real-world-mathematics")
    );
}

function getStrandKeyFromPathwayStepId(pathwayStepId: string) {
  return pathwayStepId.split("::")[1] || NUMBER_AND_PLACE_VALUE_STRAND_KEY;
}

function getRevealStepDisplayNumber(step: NumberPathwayRevealStep) {
  return step.displayOrder ?? step.order + 1;
}

function getRevealFocusLabel(
  currentStep: NumberPathwayRevealStep | null,
  groups: NumberPathwayRevealGroups,
) {
  if (!currentStep) return "No signal yet";

  if (
    currentStep.autoCheck.status === "Developing" ||
    currentStep.autoCheck.status === "Needs support"
  ) {
    return `Keep working on Step ${getRevealStepDisplayNumber(currentStep)}`;
  }

  if (
    currentStep.autoCheck.status === "Secure" ||
    currentStep.autoCheck.status === "Consolidating"
  ) {
    const nextActiveStep = [
      ...groups.currentLearningZone,
      ...groups.laterPathway,
    ].find(
      (step) =>
        step.autoCheck.status !== "Secure" &&
        step.autoCheck.status !== "Consolidating",
    );

    if (nextActiveStep) {
      return `Next focus: Step ${getRevealStepDisplayNumber(nextActiveStep)}`;
    }
  }

  return `Next focus: Step ${getRevealStepDisplayNumber(currentStep)}`;
}

function appendWorksheetEvidenceCaptureParams(
  href: string,
  worksheetResource: NonNullable<ReturnType<typeof getWorksheetResourceForPathwayStep>>,
  returnTo: string,
) {
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("worksheetEvidence", "1");
  params.set("evidenceSource", "worksheet_evidence");
  params.set("worksheetId", worksheetResource.fileName);
  params.set("worksheetTitle", worksheetResource.title);
  params.set("worksheetHref", worksheetResource.href);
  params.set("worksheetFileName", worksheetResource.fileName);
  params.set("pathwayResourceType", worksheetResource.resourceType);
  params.set("pathwayResourceTitle", worksheetResource.title);
  params.set("pathwayResourceHref", worksheetResource.href);
  params.set("pathwayResourceFileName", worksheetResource.fileName);
  params.set("includeInPortfolio", "1");
  params.set("includeInReport", "1");
  params.set("returnTo", returnTo);
  return `${path}?${params.toString()}`;
}

function getPathwayStageTone(stageIndex: number, currentStageIndex: number) {
  if (stageIndex === currentStageIndex) {
    return {
      badge: "Current focus",
      border: "#93c5fd",
      background: "#eff6ff",
      shadow: "0 10px 24px rgba(59,130,246,0.10)",
      text: "#1d4ed8",
    };
  }

  if (stageIndex === currentStageIndex + 1) {
    return {
      badge: "Next progression",
      border: "#ddd6fe",
      background: "#faf5ff",
      shadow: "0 8px 20px rgba(109,40,217,0.06)",
      text: "#6d28d9",
    };
  }

  if (stageIndex < currentStageIndex) {
    return {
      badge: "Earlier steps",
      border: "#cbd5e1",
      background: "#ffffff",
      shadow: "0 4px 14px rgba(15,23,42,0.04)",
      text: "#475569",
    };
  }

  return {
    badge: "Later progression",
    border: "#e2e8f0",
    background: "#ffffff",
    shadow: "0 4px 14px rgba(15,23,42,0.04)",
    text: "#64748b",
  };
}

function getWorkspaceDisplayedPathwayStatus(
  subjectKey: PathwaySubjectKey,
  workspace: MathematicsDetailedStrandWorkspace,
  stage: MathematicsDetailedStrandStage,
  stageIndex: number,
  currentStageIndex: number,
  step: MathematicsDetailedStrandStep,
  stepIndex: number,
  unifiedPathwayStepStateIndex: UnifiedPathwayStepStateIndex,
): {
  status: PathwayProgressStatus;
  fromSavedEvidence: boolean;
  pathwayStepId: string | null;
} {
  const stepKey = step.stepKey || buildPathwayRegistryStepKey(step.title, step.id);
  const pathwayStepId = resolveCanonicalPathwayStepIdFromParts({
    subjectKey,
    pathwayKey: workspace.key,
    stageKey: stage.key,
    stepKey,
    stepNumber: String(step.id),
  });
  const savedStatus = getUnifiedPathwayStepState(
    unifiedPathwayStepStateIndex,
    pathwayStepId,
  )?.pathwayProgressFromEvidence;

  if (savedStatus) {
    return {
      status: savedStatus,
      fromSavedEvidence: true,
      pathwayStepId,
    };
  }

  if (stageIndex < currentStageIndex) {
    return {
      status: stepIndex === stage.steps.length - 1 ? "Ready to assess" : "Secure",
      fromSavedEvidence: false,
      pathwayStepId,
    };
  }

  if (stageIndex === currentStageIndex) {
    return {
      status: stepIndex === 0 ? "Evidence started" : "Practising",
      fromSavedEvidence: false,
      pathwayStepId,
    };
  }

  if (stageIndex === currentStageIndex + 1) {
    return {
      status: stepIndex === 0 ? "Practising" : "Not started",
      fromSavedEvidence: false,
      pathwayStepId,
    };
  }

  return {
    status: "Not started" as PathwayProgressStatus,
    fromSavedEvidence: false,
    pathwayStepId,
  };
}

function buildWorkspaceStageSummaryCounts(
  subjectKey: PathwaySubjectKey,
  workspace: MathematicsDetailedStrandWorkspace,
  stage: MathematicsDetailedStrandStage,
  stageIndex: number,
  currentStageIndex: number,
  unifiedPathwayStepStateIndex: UnifiedPathwayStepStateIndex,
): StageSummaryCounts {
  return stage.steps.reduce(
    (totals, step, stepIndex) => {
      const { status, pathwayStepId } = getWorkspaceDisplayedPathwayStatus(
        subjectKey,
        workspace,
        stage,
        stageIndex,
        currentStageIndex,
        step,
        stepIndex,
        unifiedPathwayStepStateIndex,
      );
      const evidenceCount = getUnifiedPathwayStepEvidenceCount(
        unifiedPathwayStepStateIndex,
        pathwayStepId,
      );

      if (evidenceCount > 0) {
        totals.evidenceLinked += evidenceCount;
      }

      if (status === "Secure") {
        totals.secure += 1;
      } else if (status === "Ready to assess") {
        totals.readyToAssess += 1;
      } else if (status === "Evidence started") {
        totals.evidenceStarted += 1;
      } else if (status === "Practising") {
        totals.practising += 1;
      } else {
        totals.notStarted += 1;
      }

      return totals;
    },
    {
      steps: stage.steps.length,
      secure: 0,
      evidenceLinked: 0,
      readyToAssess: 0,
      evidenceStarted: 0,
      practising: 0,
      notStarted: 0,
    },
  );
}

function getDetailedStepCanonicalPathwayStepId({
  subjectKey,
  strand,
  stage,
  step,
}: {
  subjectKey: PathwaySubjectKey;
  strand: MathematicsDetailedStrandWorkspace;
  stage: MathematicsDetailedStrandStage;
  step: MathematicsDetailedStrandStep;
}) {
  const stepKey = step.stepKey || buildPathwayRegistryStepKey(step.title, step.id);
  return resolveCanonicalPathwayStepIdFromParts({
    subjectKey,
    pathwayKey: strand.key,
    stageKey: stage.key,
    stepKey,
    stepNumber: String(step.id),
  });
}

function getDetailedStepWorksheetResource({
  subjectKey,
  strand,
  stage,
  step,
}: {
  subjectKey: PathwaySubjectKey;
  strand: MathematicsDetailedStrandWorkspace;
  stage: MathematicsDetailedStrandStage;
  step: MathematicsDetailedStrandStep;
}) {
  const stepKey = step.stepKey || buildPathwayRegistryStepKey(step.title, step.id);
  const pathwayStepId = getDetailedStepCanonicalPathwayStepId({
    subjectKey,
    strand,
    stage,
    step,
  });

  return getWorksheetResourceForPathwayStep({
    pathwayStepId,
    stepKey,
    subjectKey,
    strandKey: strand.key,
    stageKey: stage.key,
  });
}

function getStepPassesWorksheetFilter(
  worksheetResource: ReturnType<typeof getWorksheetResourceForPathwayStep>,
  worksheetFilter: PathwayWorksheetFilter,
) {
  if (worksheetFilter === "with") return Boolean(worksheetResource);
  if (worksheetFilter === "missing") return !worksheetResource;
  return true;
}

function PathwaysWorkspaceBody() {
  const workspace = useCleanFamilyWorkspace();
  const { user: authUser, profile: authProfile, loading: authLoading } =
    useAuthUser();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const latestEvidenceIdFromQuery = searchParams.get("latestEvidenceId") || "";
  const sourceFromQuery = searchParams.get("source") || "";
  const showPathwayEvidenceUpdatedBanner =
    Boolean(latestEvidenceIdFromQuery) && sourceFromQuery === "my-capture";
  const canPreviewMathsStartingPoint =
    !authLoading &&
    canAccessAssessmentLab(
      {
        id: authUser?.id ?? null,
        email: authUser?.email ?? null,
        isAdmin: authProfile?.is_admin ?? false,
      },
      authProfile,
    );
  const regionalStageContext =
    workspace.profile?.countryCode || workspace.profile?.jurisdictionCode || null;
  const persistedUiState = useMemo(() => readPersistedPathwaysUiState(), []);
  const initialSubjectKey = useMemo(() => {
    const subjectParam = searchParams.get("subjectKey");
    return (
      LIVE_PATHWAY_SUBJECTS.find((subject) => subject.key === subjectParam)?.key ||
      LIVE_PATHWAY_SUBJECTS.find((subject) => subject.key === persistedUiState.selectedSubjectKey)
        ?.key ||
      DEFAULT_PATHWAY_SUBJECT_KEY
    );
  }, [persistedUiState.selectedSubjectKey, searchParams]);
  const initialStrandWasSelected = useMemo(() => {
    const strandParam = searchParams.get("strandKey");
    const subjectConfig = DETAILED_SUBJECT_CONFIGS[initialSubjectKey];
    return Boolean(
      strandParam && subjectConfig?.domainCards.some((domain) => domain.key === strandParam),
    ) || Boolean(persistedUiState.hasExplicitStrandSelection);
  }, [initialSubjectKey, persistedUiState.hasExplicitStrandSelection, searchParams]);
  const initialStrandKeyBySubject = useMemo(() => {
    const strandParam = searchParams.get("strandKey");
    const subjectConfig = DETAILED_SUBJECT_CONFIGS[initialSubjectKey];
    const queryStrandIsValid = Boolean(
      strandParam && subjectConfig?.domainCards.some((domain) => domain.key === strandParam),
    );

    return {
      ...persistedUiState.selectedStrandKeyBySubject,
      mathematics:
        initialSubjectKey === "mathematics" && queryStrandIsValid
          ? strandParam || ""
          : persistedUiState.selectedStrandKeyBySubject?.mathematics ||
            DETAILED_SUBJECT_CONFIGS.mathematics?.defaultStrandKey ||
            NUMBER_AND_PLACE_VALUE_STRAND_KEY,
      english:
        initialSubjectKey === "english" && queryStrandIsValid
          ? strandParam || ""
          : persistedUiState.selectedStrandKeyBySubject?.english ||
            DETAILED_SUBJECT_CONFIGS.english?.defaultStrandKey || "",
      science:
        initialSubjectKey === "science" && queryStrandIsValid
          ? strandParam || ""
          : persistedUiState.selectedStrandKeyBySubject?.science ||
            DETAILED_SUBJECT_CONFIGS.science?.defaultStrandKey || "",
      classical:
        initialSubjectKey === "classical" && queryStrandIsValid
          ? strandParam || ""
          : persistedUiState.selectedStrandKeyBySubject?.classical ||
            DETAILED_SUBJECT_CONFIGS.classical?.defaultStrandKey || "",
      humanities:
        initialSubjectKey === "humanities" && queryStrandIsValid
          ? strandParam || ""
          : persistedUiState.selectedStrandKeyBySubject?.humanities ||
            DETAILED_SUBJECT_CONFIGS.humanities?.defaultStrandKey || "",
      technologies:
        initialSubjectKey === "technologies" && queryStrandIsValid
          ? strandParam || ""
          : persistedUiState.selectedStrandKeyBySubject?.technologies ||
            DETAILED_SUBJECT_CONFIGS.technologies?.defaultStrandKey || "",
      arts:
        initialSubjectKey === "arts" && queryStrandIsValid
          ? strandParam || ""
          : persistedUiState.selectedStrandKeyBySubject?.arts ||
            DETAILED_SUBJECT_CONFIGS.arts?.defaultStrandKey || "",
      "health-pe":
        initialSubjectKey === "health-pe" && queryStrandIsValid
          ? strandParam || ""
          : persistedUiState.selectedStrandKeyBySubject?.["health-pe"] ||
            DETAILED_SUBJECT_CONFIGS["health-pe"]?.defaultStrandKey || "",
    } satisfies Partial<Record<PathwaySubjectKey, string>>;
  }, [initialSubjectKey, persistedUiState.selectedStrandKeyBySubject, searchParams]);
  const [selectedLearnerIdOverride, setSelectedLearnerIdOverride] = useState(
    () => searchParams.get("learnerId") || persistedUiState.selectedLearnerId || "",
  );
  // Keep subject and strand selection explicit so later planning, capture, calendar,
  // and reporting can point back to a stable subject -> strand -> stage -> step path.
  const [selectedSubjectKey, setSelectedSubjectKey] = useState<PathwaySubjectKey>(
    initialSubjectKey,
  );
  const [hasExplicitStrandSelection, setHasExplicitStrandSelection] =
    useState(initialStrandWasSelected);
  const [strandSelectorExpanded, setStrandSelectorExpanded] =
    useState(
      persistedUiState.strandSelectorExpanded ??
        (!initialStrandWasSelected && !persistedUiState.hasExplicitStrandSelection),
    );
  const [selectedStrandKeyBySubject, setSelectedStrandKeyBySubject] = useState<
    Partial<Record<PathwaySubjectKey, string>>
  >(() => initialStrandKeyBySubject);
  const [activeStageKeyByStrand, setActiveStageKeyByStrand] = useState<Record<string, string>>(
    () => persistedUiState.activeStageKeyByStrand || {},
  );
  const [expandedStepId, setExpandedStepId] = useState<string | null>(
    () => getReturnedPathwayDetailPanelId() || persistedUiState.expandedStepId || null,
  );
  const [worksheetFilter, setWorksheetFilter] = useState<PathwayWorksheetFilter>(
    () => persistedUiState.worksheetFilter || "all",
  );
  const [densityMode, setDensityMode] = useState<PathwayDensityMode>(
    () => persistedUiState.densityMode || "compact",
  );
  const [, setPathwayInteractionVersion] = useState(0);
  const [worksheetOpenedForStepId, setWorksheetOpenedForStepId] = useState("");
  const [manualCompletions, setManualCompletions] = useState<ManualPathwayCompletionMap>(
    () => readManualPathwayCompletions(),
  );
  const [unifiedPathwayStepStateIndex, setUnifiedPathwayStepStateIndex] =
    useState<UnifiedPathwayStepStateIndex>(new Map());
  const [assessmentAttempts, setAssessmentAttempts] = useState<CleanAssessmentAttempt[]>([]);
  const [onDeckItems, setOnDeckItems] = useState<LearningQueueItem[]>([]);
  const [onDeckBusyStepId, setOnDeckBusyStepId] = useState("");
  const [onDeckMessage, setOnDeckMessage] = useState<string | null>(null);
  const pathwayDetailWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const pathwayLearnerRequestEpochRef = useRef(0);
  const currentPathwaysLearnerIdRef = useRef("");
  const lastPathwaysLearnerIdRef = useRef<string | null>(null);

  useEffect(() => {
    const nextState: PersistedPathwaysUiState = {
      selectedSubjectKey,
      selectedStrandKeyBySubject,
      hasExplicitStrandSelection,
      strandSelectorExpanded,
      activeStageKeyByStrand,
      expandedStepId,
      worksheetFilter,
      densityMode,
      scrollY: typeof window === "undefined" ? 0 : window.scrollY,
    };
    writePersistedPathwaysUiState(nextState);
  }, [
    activeStageKeyByStrand,
    densityMode,
    expandedStepId,
    hasExplicitStrandSelection,
    selectedStrandKeyBySubject,
    selectedSubjectKey,
    strandSelectorExpanded,
    worksheetFilter,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const restoreScroll = Number(persistedUiState.scrollY || 0);
    if (!restoreScroll || searchParams.toString()) return;

    window.requestAnimationFrame(() => window.scrollTo({ top: restoreScroll }));
  }, [persistedUiState.scrollY, searchParams]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    function persistScrollPosition() {
      const current = readPersistedPathwaysUiState();
      writePersistedPathwaysUiState({
        ...current,
        scrollY: window.scrollY,
      });
    }

    window.addEventListener("beforeunload", persistScrollPosition);
    return () => window.removeEventListener("beforeunload", persistScrollPosition);
  }, []);

  const learnerOptions = useMemo(
    () =>
      workspace.learners.map((learner) => ({
        value: learner.id,
        label: getLearnerLabel(learner),
      })),
    [workspace.learners],
  );

  const selectedLearnerId = useMemo(() => {
    const currentIsValid = workspace.learners.some(
      (learner) => learner.id === selectedLearnerIdOverride,
    );
    if (currentIsValid) return selectedLearnerIdOverride;
    if (!workspace.learners.length) return "";
    return workspace.setupStatus.activeLearnerId || "";
  }, [selectedLearnerIdOverride, workspace.learners, workspace.setupStatus.activeLearnerId]);

  const selectedLearner = useMemo(
    () => workspace.learners.find((learner) => learner.id === selectedLearnerId) ?? null,
    [selectedLearnerId, workspace.learners],
  );
  currentPathwaysLearnerIdRef.current = selectedLearnerId;

  useEffect(() => {
    const learnerIdFromUrl = searchParams.get("learnerId") || "";
    if (
      learnerIdFromUrl &&
      learnerIdFromUrl !== selectedLearnerIdOverride &&
      workspace.learners.some((learner) => learner.id === learnerIdFromUrl)
    ) {
      setSelectedLearnerIdOverride(learnerIdFromUrl);
    }
  }, [searchParams, selectedLearnerIdOverride, workspace.learners]);

  useEffect(() => {
    if (lastPathwaysLearnerIdRef.current === selectedLearnerId) return;
    const previousLearnerId = lastPathwaysLearnerIdRef.current;
    lastPathwaysLearnerIdRef.current = selectedLearnerId;
    if (!previousLearnerId) return;

    pathwayLearnerRequestEpochRef.current += 1;
    setOnDeckItems([]);
    setUnifiedPathwayStepStateIndex(new Map());
    setAssessmentAttempts([]);
    setOnDeckBusyStepId("");
    setOnDeckMessage(null);
  }, [selectedLearnerId]);

  useEffect(() => {
    if (!selectedLearnerId) return;
    const current = readPersistedPathwaysUiState();
    writePersistedPathwaysUiState({
      ...current,
      selectedLearnerId,
    });
  }, [selectedLearnerId]);

  const selectedLearnerLabel = getLearnerLabel(selectedLearner);
  const hasMultipleLearners = workspace.learners.length > 1;
  const learnerSetupKnown = !workspace.loading && !workspace.schemaMissing;
  const missingLearnerSetup = learnerSetupKnown && !workspace.setupStatus.hasLearner;
  const planningSetupKnown = !workspace.setupLoading;
  const missingLearningYearSetup = planningSetupKnown && !workspace.setupStatus.hasLearningYear;
  const missingLearningPeriodSetup =
    planningSetupKnown &&
    workspace.setupStatus.hasLearningYear &&
    !workspace.setupStatus.hasTeachingPeriod;
  const missingSetupItems = [
    missingLearnerSetup ? "a learner" : null,
    missingLearningYearSetup ? "a learning year" : null,
    missingLearningPeriodSetup ? "your first learning period" : null,
  ].filter(Boolean) as string[];
  const missingSetupSummary = formatMissingSetupItems(missingSetupItems);
  const recognisedLearnerFocusStageKey = useMemo(
    () => tryInferPathwayStageFromYearLevel(selectedLearner?.yearLevel),
    [selectedLearner?.yearLevel],
  );
  const currentLearnerFocusStageKey = useMemo(
    () => recognisedLearnerFocusStageKey || inferPathwayStageFromYearLevel(selectedLearner?.yearLevel),
    [recognisedLearnerFocusStageKey, selectedLearner?.yearLevel],
  );

  const selectedSubject =
    LIVE_PATHWAY_SUBJECTS.find((subject) => subject.key === selectedSubjectKey) ||
    LIVE_PATHWAY_SUBJECTS[0] ||
    PATHWAY_SUBJECTS[0];
  const selectedDetailedSubjectConfig = isCustomerPathwaySubjectActive(
    selectedSubject,
    DETAILED_SUBJECT_CONFIGS[selectedSubjectKey],
  )
    ? DETAILED_SUBJECT_CONFIGS[selectedSubjectKey] || null
    : null;
  const selectedSubjectSupportsDetailedPathways = Boolean(selectedDetailedSubjectConfig);
  const selectedStrandKey = selectedDetailedSubjectConfig
    ? selectedStrandKeyBySubject[selectedSubjectKey] || selectedDetailedSubjectConfig.defaultStrandKey
    : "";
  const selectedSubjectDomainCards = selectedDetailedSubjectConfig?.domainCards || [];
  const selectedSubjectDomain =
    selectedSubjectDomainCards.find((domain) => domain.key === selectedStrandKey) ||
    selectedSubjectDomainCards[0] ||
    EMPTY_STRAND_CARD;
  const selectedSubjectWorkspace = useMemo(() => {
    if (!selectedDetailedSubjectConfig) return null;

    const buildWorkspace = selectedDetailedSubjectConfig.workspaceBuilders[selectedStrandKey];
    return buildWorkspace ? buildWorkspace(currentLearnerFocusStageKey) : null;
  }, [currentLearnerFocusStageKey, selectedDetailedSubjectConfig, selectedStrandKey]);
  const selectedStrandIsActive =
    selectedSubjectSupportsDetailedPathways && hasExplicitStrandSelection;

  function handleSelectPathwaysLearner(nextLearnerId: string) {
    const nextLearner = workspace.learners.find((learner) => learner.id === nextLearnerId);
    if (!nextLearner || nextLearner.id === selectedLearnerId) return;

    pathwayLearnerRequestEpochRef.current += 1;
    currentPathwaysLearnerIdRef.current = nextLearner.id;
    setOnDeckItems([]);
    setUnifiedPathwayStepStateIndex(new Map());
    setAssessmentAttempts([]);
    setOnDeckBusyStepId("");
    setOnDeckMessage(null);
    setSelectedLearnerIdOverride(nextLearner.id);

    const params = new URLSearchParams(searchParams.toString());
    params.set("learnerId", nextLearner.id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    trackPathwayAnalyticsEvent("pathway_learner_changed");
  }

  const reloadOnDeckItems = useCallback(async () => {
    if (
      !workspace.profile ||
      workspace.schemaMissing ||
      workspace.requiresFamilyCreation ||
      !selectedLearnerId
    ) {
      setOnDeckItems([]);
      return;
    }

    const requestLearnerId = selectedLearnerId;
    const requestEpoch = pathwayLearnerRequestEpochRef.current;

    try {
      const nextItems = await listLearningQueueItems(
        workspace.profile.id,
        requestLearnerId,
      );
      if (
        requestEpoch !== pathwayLearnerRequestEpochRef.current ||
        requestLearnerId !== currentPathwaysLearnerIdRef.current
      ) {
        return;
      }
      setOnDeckItems(nextItems);
    } catch {
      if (
        requestEpoch !== pathwayLearnerRequestEpochRef.current ||
        requestLearnerId !== currentPathwaysLearnerIdRef.current
      ) {
        return;
      }
      setOnDeckItems([]);
    }
  }, [
    selectedLearnerId,
    workspace.profile,
    workspace.requiresFamilyCreation,
    workspace.schemaMissing,
  ]);

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(async () => {
      if (!active) return;
      await reloadOnDeckItems();
    });

    return () => {
      active = false;
    };
  }, [reloadOnDeckItems]);

  const handlePutStepOnDeck = useCallback(
    async (registryItem: PathwayStepRegistryItem) => {
      if (!workspace.profile || !selectedLearnerId) return;
      setOnDeckBusyStepId(registryItem.id);
      setOnDeckMessage(null);
      try {
        const result = await addPathwayStepToLearningQueue({
          familyId: workspace.profile.id,
          learnerId: selectedLearnerId,
          registryItem,
        });
        await reloadOnDeckItems();
        setOnDeckMessage(result.created ? "Added to On Deck." : "Already on deck.");
        trackPathwayAnalyticsEvent("on_deck_item_added", {
          subjectKey: registryItem.subjectKey,
          strandKey: registryItem.strandKey,
          stageKey: registryItem.stageKey,
          stepKey: registryItem.stepKey,
          pathwayStepId: registryItem.id,
        });
      } catch (error) {
        setOnDeckMessage(
          String((error as { message?: unknown })?.message || "We could not update On Deck."),
        );
      } finally {
        setOnDeckBusyStepId("");
      }
    },
    [reloadOnDeckItems, selectedLearnerId, workspace.profile],
  );

  const handleRemoveStepFromDeck = useCallback(
    async (queueItemId: string, registryItem: PathwayStepRegistryItem | null) => {
      if (!workspace.profile) return;
      setOnDeckBusyStepId(registryItem?.id || queueItemId);
      setOnDeckMessage(null);
      try {
        await removeLearningQueueItem(workspace.profile.id, queueItemId);
        await reloadOnDeckItems();
        setOnDeckMessage("Removed from On Deck.");
        if (registryItem) {
          trackPathwayAnalyticsEvent("on_deck_item_removed", {
            subjectKey: registryItem.subjectKey,
            strandKey: registryItem.strandKey,
            stageKey: registryItem.stageKey,
            stepKey: registryItem.stepKey,
            pathwayStepId: registryItem.id,
          });
        }
      } catch (error) {
        setOnDeckMessage(
          String((error as { message?: unknown })?.message || "We could not update On Deck."),
        );
      } finally {
        setOnDeckBusyStepId("");
      }
    },
    [reloadOnDeckItems, workspace.profile],
  );

  const reloadUnifiedPathwayStepState = useCallback(async () => {
    if (
      !workspace.profile ||
      workspace.schemaMissing ||
      workspace.requiresFamilyCreation ||
      !selectedLearnerId
    ) {
      setUnifiedPathwayStepStateIndex(new Map());
      return;
    }

    const requestLearnerId = selectedLearnerId;
    const requestEpoch = pathwayLearnerRequestEpochRef.current;

    try {
      const [evidenceEntries, assessmentStatuses] = await Promise.all([
        listCleanEvidenceEntries(workspace.profile.id, {
          learnerId: requestLearnerId,
        }),
        listCleanAssessmentSkillStatuses(workspace.profile.id, requestLearnerId),
      ]);

      if (
        requestEpoch !== pathwayLearnerRequestEpochRef.current ||
        requestLearnerId !== currentPathwaysLearnerIdRef.current
      ) {
        return;
      }

      setUnifiedPathwayStepStateIndex(
        buildUnifiedPathwayStepStateIndex({
          evidenceEntries,
          assessmentStatuses,
        }),
      );
    } catch {
      if (
        requestEpoch !== pathwayLearnerRequestEpochRef.current ||
        requestLearnerId !== currentPathwaysLearnerIdRef.current
      ) {
        return;
      }
      setUnifiedPathwayStepStateIndex(new Map());
    }
  }, [
    selectedLearnerId,
    workspace.profile,
    workspace.requiresFamilyCreation,
    workspace.schemaMissing,
  ]);

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(() => {
      if (active) {
        void reloadUnifiedPathwayStepState();
      }
    });

    return () => {
      active = false;
    };
  }, [reloadUnifiedPathwayStepState]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") {
        void reloadUnifiedPathwayStepState();
      }
    }

    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [reloadUnifiedPathwayStepState]);

  useEffect(() => {
    if (!workspace.profile || !selectedLearnerId) return;

    const channel = supabase
      .channel(`pathway-evidence-${workspace.profile.id}-${selectedLearnerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "evidence_entries",
          filter: `learner_id=eq.${selectedLearnerId}`,
        },
        () => {
          void reloadUnifiedPathwayStepState();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [reloadUnifiedPathwayStepState, selectedLearnerId, workspace.profile]);

  useEffect(() => {
    let active = true;

    async function loadAssessmentAttempts() {
      if (
        !workspace.profile ||
        workspace.schemaMissing ||
        workspace.requiresFamilyCreation ||
        !selectedLearnerId
      ) {
        setAssessmentAttempts([]);
        return;
      }

      const requestLearnerId = selectedLearnerId;
      const requestEpoch = pathwayLearnerRequestEpochRef.current;

      try {
        const nextAttempts = await listAssessmentAttemptsForLearner(workspace.profile.id, {
          learnerId: requestLearnerId,
          subjectKey: selectedSubjectKey,
          strandKey: selectedStrandKey,
          status: "completed",
          limit: 50,
        });

        if (
          !active ||
          requestEpoch !== pathwayLearnerRequestEpochRef.current ||
          requestLearnerId !== currentPathwaysLearnerIdRef.current
        ) {
          return;
        }
        setAssessmentAttempts(nextAttempts);
      } catch {
        if (
          !active ||
          requestEpoch !== pathwayLearnerRequestEpochRef.current ||
          requestLearnerId !== currentPathwaysLearnerIdRef.current
        ) {
          return;
        }
        setAssessmentAttempts([]);
      }
    }

    void loadAssessmentAttempts();

    return () => {
      active = false;
    };
  }, [
    selectedLearnerId,
    selectedStrandKey,
    selectedSubjectKey,
    workspace.profile,
    workspace.requiresFamilyCreation,
    workspace.schemaMissing,
  ]);

  const selectedWorkspaceStageIndex = useMemo(() => {
    if (!selectedSubjectWorkspace) return -1;
    if (
      selectedSubjectKey === "classical" &&
      !recognisedLearnerFocusStageKey
    ) {
      return -1;
    }

    const currentStageIndex = selectedSubjectWorkspace.stages.findIndex(
      (stage) => stage.key === selectedSubjectWorkspace.currentFocusStageKey,
    );
    return currentStageIndex >= 0 ? currentStageIndex : 0;
  }, [
    recognisedLearnerFocusStageKey,
    selectedSubjectKey,
    selectedSubjectWorkspace,
  ]);
  const selectedWorkspaceCurrentStage = useMemo(() => {
    if (!selectedSubjectWorkspace) return null;
    return selectedSubjectWorkspace.stages[selectedWorkspaceStageIndex] || null;
  }, [selectedSubjectWorkspace, selectedWorkspaceStageIndex]);
  const selectedWorkspaceActiveStageKey = useMemo(() => {
    if (!selectedSubjectWorkspace) return "";
    const queryStageKey = searchParams.get("stageKey") || "";
    const persistedStageKey = activeStageKeyByStrand[selectedSubjectWorkspace.key] || "";
    const preferredStageKey =
      queryStageKey ||
      persistedStageKey ||
      selectedSubjectWorkspace.currentFocusStageKey ||
      selectedSubjectWorkspace.stages[selectedWorkspaceStageIndex]?.key ||
      selectedSubjectWorkspace.stages[0]?.key ||
      "";

    return selectedSubjectWorkspace.stages.some((stage) => stage.key === preferredStageKey)
      ? preferredStageKey
      : selectedSubjectWorkspace.stages[0]?.key || "";
  }, [
    activeStageKeyByStrand,
    searchParams,
    selectedSubjectWorkspace,
    selectedWorkspaceStageIndex,
  ]);
  const selectedWorkspaceActiveStageIndex = useMemo(() => {
    if (!selectedSubjectWorkspace) return -1;
    return Math.max(
      0,
      selectedSubjectWorkspace.stages.findIndex(
        (stage) => stage.key === selectedWorkspaceActiveStageKey,
      ),
    );
  }, [selectedSubjectWorkspace, selectedWorkspaceActiveStageKey]);
  const selectedWorkspaceActiveStage = useMemo(() => {
    if (!selectedSubjectWorkspace) return null;
    return selectedSubjectWorkspace.stages[selectedWorkspaceActiveStageIndex] || null;
  }, [selectedSubjectWorkspace, selectedWorkspaceActiveStageIndex]);

  const selectedWorkspaceSnapshot = useMemo(() => {
    if (!selectedSubjectWorkspace || !selectedWorkspaceCurrentStage) return null;

    return buildWorkspaceStageSummaryCounts(
      selectedSubjectKey,
      selectedSubjectWorkspace,
      selectedWorkspaceCurrentStage,
      selectedWorkspaceStageIndex,
      selectedWorkspaceStageIndex,
      unifiedPathwayStepStateIndex,
    );
  }, [
    selectedSubjectKey,
    selectedSubjectWorkspace,
    selectedWorkspaceCurrentStage,
    selectedWorkspaceStageIndex,
    unifiedPathwayStepStateIndex,
  ]);
  const numberPathwayRevealGroups = useMemo(() => {
    if (
      !selectedSubjectWorkspace ||
      !supportsExactStepPathwayContext(selectedSubjectKey, selectedSubjectWorkspace.key)
    ) {
      return null;
    }

    const orderedSteps = selectedSubjectWorkspace.stages.flatMap((stage) =>
      stage.steps.map((step) => {
        const stepKey = step.stepKey || buildPathwayRegistryStepKey(step.title, step.id);
        const pathwayStepId = resolveCanonicalPathwayStepIdFromParts({
          subjectKey: selectedSubjectKey,
          pathwayKey: selectedSubjectWorkspace.key,
          stageKey: stage.key,
          stepKey,
          stepNumber: String(step.id),
        }) || [
          selectedSubjectKey,
          selectedSubjectWorkspace.key,
          stage.key,
          stepKey,
        ].join("::");

        return {
          id: step.id,
          displayOrder: 0,
          title: step.title,
          stageKey: stage.key,
          stageTitle: getRegionalStageLabel(stage.key, regionalStageContext, stage.title),
          stepKey,
          pathwayStepId,
        };
      }),
    ).map((step, index) => ({ ...step, displayOrder: index + 1 }));

    const evidenceStatusByPathwayStepId = new Map<string, NumberPathwayEvidenceStatusOverride>();
    orderedSteps.forEach((step) => {
      const stepState = getUnifiedPathwayStepState(unifiedPathwayStepStateIndex, step.pathwayStepId);
      const evidenceStatus = getNumberAutoCheckStatusFromEvidence(
        stepState?.pathwayProgressFromEvidence,
        stepState?.latestEvidenceProgressLevel,
      );
      if (evidenceStatus) {
        evidenceStatusByPathwayStepId.set(step.pathwayStepId, {
          status: evidenceStatus,
          updatedAt: stepState?.latestEvidenceStatusAt || 0,
        });
      }
    });

    return getNumberPathwayRevealGroups(orderedSteps, assessmentAttempts, {
      subjectKey: selectedSubjectKey,
      strandKey: selectedSubjectWorkspace.key,
      evidenceStatusByPathwayStepId,
    });
  }, [
    assessmentAttempts,
    regionalStageContext,
    selectedSubjectKey,
    selectedSubjectWorkspace,
    unifiedPathwayStepStateIndex,
  ]);
  const currentLearningZoneStartStep =
    numberPathwayRevealGroups?.currentLearningZone[0] || null;
  const selectedSubjectDefaultPathwayStepId = useMemo(() => {
    if (!selectedSubjectWorkspace) return "";
    if (
      selectedSubjectKey === "classical" &&
      recognisedLearnerFocusStageKey !== "middle-primary"
    ) {
      return "";
    }
    return getDefaultPathwayStepIdForWorkspace(
      selectedSubjectKey,
      selectedSubjectWorkspace,
    ) || "";
  }, [
    recognisedLearnerFocusStageKey,
    selectedSubjectKey,
    selectedSubjectWorkspace,
  ]);
  const selectedWorkspaceCurrentStageTitle = selectedWorkspaceCurrentStage
    ? getRegionalStageLabel(
        selectedWorkspaceCurrentStage.key,
        regionalStageContext,
        selectedWorkspaceCurrentStage.title,
      )
    : null;
  const currentLearningZoneStageTitle =
    currentLearningZoneStartStep?.stageTitle ||
    selectedWorkspaceCurrentStageTitle ||
    "Choose a strand below";
  const currentStageEvidenceCount = selectedWorkspaceSnapshot?.evidenceLinked || 0;
  const nextActionLabel = currentStageEvidenceCount
    ? "Add to Portfolio"
    : "Open current step";
  const selectedSubjectSummaryTitle = selectedSubjectSupportsDetailedPathways
    ? selectedSubjectWorkspace?.title ||
      selectedSubjectDomain.title ||
      `${selectedSubject.title} pathways`
    : `${selectedSubject.title} pathways`;
  const selectedSubjectSummaryHelper = selectedSubjectSupportsDetailedPathways
    ? `Current focus: ${currentLearningZoneStageTitle}.`
    : selectedSubject.guidance;
  const selectedSubjectStatusLabel = selectedSubjectSupportsDetailedPathways
    ? "View details"
    : "Coming gradually";
  const topSnapshotTitle = selectedStrandIsActive
    ? selectedSubjectSummaryTitle
    : "Choose a pathway strand below";
  const topSnapshotStageLabel = selectedStrandIsActive
    ? currentLearningZoneStageTitle
    : "Select a strand to see the current pathway";
  const topSnapshotStagePrefix = selectedStrandIsActive
    ? "Focus: "
    : "Pathway view: ";
  const topSnapshotNextAction = selectedStrandIsActive
    ? nextActionLabel
    : "Choose a strand";
  const pathwaysHeading = selectedLearner
    ? `${selectedLearnerLabel}'s current pathway`
    : "My Pathways";

  const capturePathBase = pathname.startsWith("/clean-my-pathways")
    ? "/clean-my-capture"
    : "/my-capture";
  const pathwaysPathBase = pathname.startsWith("/clean-my-pathways")
    ? "/clean-my-pathways"
    : "/my-pathways";
  const placementPathBase = `${pathwaysPathBase}/placement`;
  const requestedPathwayStepId = searchParams.get("pathwayStepId") || "";
  const pathwayExplorerForcedOpen = Boolean(
    requestedPathwayStepId || getReturnedPathwayDetailPanelId(),
  );
  const [pathwayExplorerOpen, setPathwayExplorerOpen] = useState(
    () => pathwayExplorerForcedOpen,
  );
  const selectedPlacement = useMemo(() => {
    if (!selectedLearner || !selectedStrandKey) return null;
    return readPathwayPlacement(
      selectedLearner.id,
      selectedSubjectKey,
      selectedStrandKey,
    );
  }, [selectedLearner, selectedStrandKey, selectedSubjectKey]);
  const selectedPlacementStep = useMemo(() => {
    const fallbackFocusStepId =
      currentLearningZoneStartStep?.pathwayStepId ||
      selectedSubjectDefaultPathwayStepId ||
      "";
    let focusStepId =
      requestedPathwayStepId ||
      selectedPlacement?.pathwayStepId ||
      fallbackFocusStepId;
    if (
      !requestedPathwayStepId &&
      selectedPlacement?.pathwayStepId &&
      fallbackFocusStepId &&
      selectedPlacement.pathwayStepId !== fallbackFocusStepId
    ) {
      const placedStepState = getUnifiedPathwayStepState(
        unifiedPathwayStepStateIndex,
        selectedPlacement.pathwayStepId,
      );
      const placedEvidenceStatus = getNumberAutoCheckStatusFromEvidence(
        placedStepState?.pathwayProgressFromEvidence,
        placedStepState?.latestEvidenceProgressLevel,
      );
      if (placedEvidenceStatus === "Secure") {
        focusStepId = fallbackFocusStepId;
      }
    }
    if (!focusStepId) return null;
    const focusStep = getAllPathwaySteps().find((step) => step.id === focusStepId) || null;
    if (
      focusStep &&
      focusStep.subjectKey === selectedSubjectKey &&
      focusStep.strandKey === selectedStrandKey
    ) {
      return focusStep;
    }
    return (
      getAllPathwaySteps().find((step) => step.id === fallbackFocusStepId) || null
    );
  }, [
    currentLearningZoneStartStep,
    requestedPathwayStepId,
    selectedPlacement,
    selectedStrandKey,
    selectedSubjectDefaultPathwayStepId,
    selectedSubjectKey,
    unifiedPathwayStepStateIndex,
  ]);
  const selectedPlacementStrandSteps = useMemo(
    () =>
      selectedPlacementStep
        ? getAllPathwaySteps().filter(
            (step) =>
              step.subjectKey === selectedPlacementStep.subjectKey &&
              step.strandKey === selectedPlacementStep.strandKey,
          )
        : [],
    [selectedPlacementStep],
  );
  const selectedPlacementOnDeckItem = useMemo(
    () =>
      selectedPlacementStep
        ? onDeckItems.find(
            (item) =>
              item.learnerId === selectedLearnerId &&
              item.pathwayStepId === selectedPlacementStep.id,
          ) || null
        : null,
    [onDeckItems, selectedLearnerId, selectedPlacementStep],
  );
  const selectedPlacementStepIndex = selectedPlacementStep
    ? selectedPlacementStrandSteps.findIndex((step) => step.id === selectedPlacementStep.id)
    : -1;
  const previousPlacementStep =
    selectedPlacementStepIndex > 0
      ? selectedPlacementStrandSteps[selectedPlacementStepIndex - 1]
      : null;
  const nextPlacementStep =
    selectedPlacementStepIndex >= 0 &&
    selectedPlacementStepIndex < selectedPlacementStrandSteps.length - 1
      ? selectedPlacementStrandSteps[selectedPlacementStepIndex + 1]
      : null;
  const placementEntryHref = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedLearnerId) {
      params.set("learnerId", selectedLearnerId);
    }
    params.set("subjectKey", selectedSubjectKey);
    if (selectedStrandKey) {
      params.set("strandKey", selectedStrandKey);
    }
    return `${placementPathBase}?${params.toString()}`;
  }, [placementPathBase, selectedLearnerId, selectedStrandKey, selectedSubjectKey]);
  const manualPlacementEntryHref = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedLearnerId) {
      params.set("learnerId", selectedLearnerId);
    }
    params.set("subjectKey", selectedSubjectKey);
    if (selectedStrandKey) {
      params.set("strandKey", selectedStrandKey);
    }
    params.set("mode", "manual");
    return `${placementPathBase}?${params.toString()}`;
  }, [placementPathBase, selectedLearnerId, selectedStrandKey, selectedSubjectKey]);
  const selectedPlacementReturnHref = selectedPlacementStep
    ? buildPathwayStepReturnHref({
        pathname,
        subjectKey: selectedPlacementStep.subjectKey,
        strandKey: selectedPlacementStep.strandKey,
        stageKey: selectedPlacementStep.stageKey,
        pathwayStepId: selectedPlacementStep.id,
        stepKey: selectedPlacementStep.stepKey,
        learnerId: selectedLearnerId,
        detailPanelId: `pathway-step-${selectedPlacementStep.strandKey}-${selectedPlacementStep.stageKey}-${selectedPlacementStep.stepKey}`,
      })
    : pathname;
  const selectedPlacementPlanHref = selectedPlacementStep
    ? buildPathwayCalendarHandoffHref({
        calendarPathname: pathname.startsWith("/clean-my-pathways")
          ? "/clean-my-calendar"
          : "/my-calendar",
        learnerId: selectedLearnerId,
        registryItem: selectedPlacementStep,
        returnTo: selectedPlacementReturnHref,
      })
    : "";
  const selectedPlacementWorksheet = selectedPlacementStep
    ? getWorksheetResourceForPathwayStep({
        pathwayStepId: selectedPlacementStep.id,
        stepKey: selectedPlacementStep.stepKey,
        subjectKey: selectedPlacementStep.subjectKey,
        strandKey: selectedPlacementStep.strandKey,
        stageKey: selectedPlacementStep.stageKey,
      })
    : null;
  const selectedPlacementStageTitle =
    selectedPlacementWorksheet?.stageDisplay ||
    selectedPlacementStep?.stageTitle ||
    selectedWorkspaceCurrentStageTitle;
  const selectedPlacementUnifiedState = selectedPlacementStep
    ? getUnifiedPathwayStepState(unifiedPathwayStepStateIndex, selectedPlacementStep.id)
    : null;
  const selectedPlacementLatestEvidenceEntry =
    selectedPlacementUnifiedState?.latestEvidenceEntry ?? null;
  const selectedPlacementEvidenceProgressMeta =
    selectedPlacementUnifiedState?.latestStatusSource === "evidence"
      ? getWorksheetEvidenceProgressMeta(selectedPlacementLatestEvidenceEntry)
      : null;
  const selectedPlacementHasEvidenceAttachment =
    Boolean(selectedPlacementLatestEvidenceEntry?.imageUrl) ||
    Boolean(selectedPlacementLatestEvidenceEntry?.attachmentUrls.length);
  const selectedPlacementEvidenceDate = formatWorksheetEvidenceDate(
    selectedPlacementLatestEvidenceEntry,
  );
  const selectedPlacementCaptureHref = useMemo(() => {
    if (!selectedPlacementStep) return capturePathBase;

    const params = buildPathwayCaptureSearchParams(
      {
        source: "my-pathways",
        subjectKey: selectedPlacementStep.subjectKey,
        subjectLabel: selectedSubject.title,
        pathwayKey: selectedPlacementStep.strandKey,
        pathwayLabel: selectedSubjectWorkspace?.title || selectedPlacementStep.strandKey,
        stageKey: selectedPlacementStep.stageKey,
        stageLabel: selectedPlacementStageTitle,
        pathwayStepId: selectedPlacementStep.id,
        stepKey: selectedPlacementStep.stepKey,
        stepNumber: String(
          selectedPlacementStep.legacyStepNumber ||
            selectedPlacementStep.stepOrder ||
            selectedPlacementStep.stepKey,
        ),
        stepTitle: selectedPlacementStep.stepTitle,
        stepMeaning: selectedPlacementStep.stepDescription,
        skillFocus: selectedPlacementStep.stepTitle,
      },
      {
        learnerId: selectedLearnerId || null,
        learningAreaKey: selectedPlacementStep.subjectKey,
        learningAreaLabel: selectedSubject.title,
      },
    );

    return appendPathwayCaptureReturnTo(
      `${capturePathBase}?${params.toString()}`,
      selectedPlacementReturnHref,
    );
  }, [
    capturePathBase,
    selectedLearnerId,
    selectedPlacementReturnHref,
    selectedPlacementStageTitle,
    selectedPlacementStep,
    selectedSubject.title,
    selectedSubjectWorkspace?.title,
  ]);
  const selectedPlacementProgressStory = selectedPlacementStep
    ? buildExplainableProgressStory({
        pathwayStepId: selectedPlacementStep.id,
        stepState: selectedPlacementUnifiedState,
        attempts: assessmentAttempts,
      })
    : null;
  const selectedPlacementExactStepContext = selectedPlacementStep
    ? supportsExactStepPathwayContext(
        selectedPlacementStep.subjectKey,
        selectedPlacementStep.strandKey,
      )
    : false;
  const selectedPlacementAssessment = selectedPlacementExactStepContext && selectedPlacementStep
    ? getStepAssessmentForPathwayStep({
        pathwayStepId: selectedPlacementStep.id,
        stepKey: selectedPlacementStep.stepKey,
        strandKey: selectedPlacementStep.strandKey,
      })
    : null;
  const selectedPlacementPractice = selectedPlacementExactStepContext && selectedPlacementStep
    ? getStepPracticeForPathwayStep({
        pathwayStepId: selectedPlacementStep.id,
        stepKey: selectedPlacementStep.stepKey,
        strandKey: selectedPlacementStep.strandKey,
      })
    : null;
  const selectedPlacementAssessmentHref = selectedPlacementAssessment
    ? `/assessments/number?${new URLSearchParams({
        source: "my-pathways",
        stepAssessmentKey: selectedPlacementAssessment.key,
        subjectKey: selectedPlacementAssessment.subjectKey,
        strandKey: selectedPlacementAssessment.strandKey,
        stageKey: selectedPlacementAssessment.stageKey,
        pathwayStepId: selectedPlacementAssessment.pathwayStepId,
        stepKey: selectedPlacementAssessment.stepKey,
        progressionBandKey: selectedPlacementAssessment.progressionBandKey,
        itemBankKey: selectedPlacementAssessment.parentItemBankKey,
        learnerId: selectedLearnerId,
        returnTo: selectedPlacementReturnHref,
      }).toString()}`
    : "";
  const selectedPlacementPracticeHref = selectedPlacementPractice
    ? `/practice/number-targeted?${new URLSearchParams({
        source: "my-pathways",
        stepPracticeKey: selectedPlacementPractice.key,
        subjectKey: selectedPlacementPractice.subjectKey,
        strandKey: selectedPlacementPractice.strandKey,
        stageKey: selectedPlacementPractice.stageKey,
        pathwayStepId: selectedPlacementPractice.pathwayStepId,
        stepKey: selectedPlacementPractice.stepKey,
        learnerId: selectedLearnerId,
        returnTo: selectedPlacementReturnHref,
      }).toString()}`
    : "";
  const selectedPlacementNextStepHref = nextPlacementStep
    ? buildPathwayStepReturnHref({
        pathname,
        subjectKey: nextPlacementStep.subjectKey,
        strandKey: nextPlacementStep.strandKey,
        stageKey: nextPlacementStep.stageKey,
        pathwayStepId: nextPlacementStep.id,
        stepKey: nextPlacementStep.stepKey,
        learnerId: selectedLearnerId,
        detailPanelId: `pathway-step-${nextPlacementStep.strandKey}-${nextPlacementStep.stageKey}-${nextPlacementStep.stepKey}`,
      })
    : "";
  const selectedPlacementManualComplete = selectedPlacementStep
    ? Boolean(
        manualCompletions[
          buildManualPathwayCompletionKey(selectedLearnerId, selectedPlacementStep.id)
        ]?.completed,
      )
    : false;
  const selectedPlacementComplete =
    selectedPlacementManualComplete ||
    isUnifiedPathwayStepComplete(selectedPlacementUnifiedState) ||
    selectedPlacementEvidenceProgressMeta?.label === "Secure" ||
    selectedPlacementProgressStory?.currentProgress === "Secure";
  const hasUsablePathwaysWorkingState = Boolean(
    selectedLearner &&
      selectedPlacementStep &&
      selectedPlacementProgressStory,
  );
  const showPathwaysSetupBanner = shouldShowPathwaysSetupGuidance({
    missingSetupItems,
    missingLearnerSetup,
    hasValidSelectedLearner: Boolean(selectedLearner),
    hasUsablePathwaysWorkingState,
  });
  function updateCurrentPathwayStep(
    nextStep: typeof selectedPlacementStep,
    method: PathwayPlacementMethod,
  ) {
    if (!nextStep || !selectedLearner) return;
    writePathwayInteractionStarted(
      selectedLearner.id,
      nextStep.subjectKey,
      nextStep.strandKey,
    );
    setPathwayInteractionVersion((current) => current + 1);

    savePathwayPlacement({
      learnerId: selectedLearner.id,
      subjectKey: nextStep.subjectKey,
      strandKey: nextStep.strandKey,
      pathwayStepId: nextStep.id,
      method,
    });

    const params = new URLSearchParams(searchParams.toString());
    params.set("learnerId", selectedLearner.id);
    params.set("subjectKey", nextStep.subjectKey);
    params.set("strandKey", nextStep.strandKey);
    params.set("pathwayStepId", nextStep.id);
    params.set("placement", "1");
    router.push(`${pathname}?${params.toString()}`);
  }

  function markSelectedPathwayInteraction() {
    if (!selectedPlacementStep || !selectedLearner) return;
    writePathwayInteractionStarted(
      selectedLearner.id,
      selectedPlacementStep.subjectKey,
      selectedPlacementStep.strandKey,
    );
    setPathwayInteractionVersion((current) => current + 1);
  }

  function markSelectedWorksheetOpened() {
    markSelectedPathwayInteraction();
    if (selectedPlacementStep) {
      setWorksheetOpenedForStepId(
        selectedPlacementStep.stepKey ||
          selectedPlacementStep.legacyStepNumber ||
          selectedPlacementStep.stepTitle,
      );
    }
  }

  function replacePathwayViewParams(nextSubjectKey: PathwaySubjectKey, nextStrandKey: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("subjectKey", nextSubjectKey);
    params.set("strandKey", nextStrandKey);
    params.delete("stageKey");
    params.delete("pathwayStepId");
    params.delete("stepKey");
    params.delete("latestEvidenceId");
    params.delete("source");
    if (selectedLearnerId) {
      params.set("learnerId", selectedLearnerId);
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function handleSelectSubject(nextSubjectKey: PathwaySubjectKey) {
    const nextSubject = PATHWAY_SUBJECTS.find((subject) => subject.key === nextSubjectKey);
    if (
      !nextSubject ||
      !isCustomerPathwaySubjectActive(nextSubject, DETAILED_SUBJECT_CONFIGS[nextSubjectKey])
    ) {
      return;
    }

    const nextStrandKey =
      DETAILED_SUBJECT_CONFIGS[nextSubjectKey]?.defaultStrandKey ||
      selectedStrandKeyBySubject[nextSubjectKey] ||
      "";
    setSelectedSubjectKey(nextSubjectKey);
    setSelectedStrandKeyBySubject((current) => ({
      ...current,
      [nextSubjectKey]: nextStrandKey,
    }));
    setHasExplicitStrandSelection(Boolean(nextStrandKey));
    setStrandSelectorExpanded(!nextStrandKey);
    setExpandedStepId(null);
    replacePathwayViewParams(nextSubjectKey, nextStrandKey);
    trackPathwayAnalyticsEvent("pathway_subject_selected", { subjectKey: nextSubjectKey });
  }

  function handleSelectSubjectStrand(nextStrandKey: string) {
    setSelectedStrandKeyBySubject((current) => ({
      ...current,
      [selectedSubjectKey]: nextStrandKey,
    }));
    setHasExplicitStrandSelection(true);
    setStrandSelectorExpanded(false);
    setExpandedStepId(null);
    replacePathwayViewParams(selectedSubjectKey, nextStrandKey);
    trackPathwayAnalyticsEvent("pathway_strand_selected", {
      subjectKey: selectedSubjectKey,
      strandKey: nextStrandKey,
    });

    const workspaceEl = pathwayDetailWorkspaceRef.current;
    if (!workspaceEl) return;

    workspaceEl.scrollIntoView({ behavior: "smooth", block: "start" });
    workspaceEl.focus({ preventScroll: true });
  }

  function handleSelectWorkspaceStage(stageKey: string) {
    if (!selectedSubjectWorkspace) return;
    setActiveStageKeyByStrand((current) => ({
      ...current,
      [selectedSubjectWorkspace.key]: stageKey,
    }));
    setExpandedStepId(null);

    const params = new URLSearchParams(searchParams.toString());
    params.set("stageKey", stageKey);
    if (selectedLearnerId) {
      params.set("learnerId", selectedLearnerId);
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function handleManualCompletionChange(pathwayStepId: string, completed: boolean) {
    if (!pathwayStepId) return;
    const key = buildManualPathwayCompletionKey(selectedLearnerId, pathwayStepId);
    setManualCompletions((current) => {
      const next = { ...current };
      if (completed) {
        next[key] = {
          completed: true,
          completedAt: new Date().toISOString(),
        };
      } else {
        delete next[key];
      }
      writeManualPathwayCompletions(next);
      return next;
    });
  }

  function handlePathwayProgressSaved() {
    void reloadUnifiedPathwayStepState();
  }

  return (
    <div style={shellStyle}>
      <style jsx global>{`
        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }

        .mylearna-pathway-guidance-mobile {
          display: none;
        }

        @media (max-width: 720px) {
          .mylearna-pathway-return-banner {
            align-items: flex-start !important;
          }

          .mylearna-pathway-step-card {
            padding: 10px !important;
            gap: 8px !important;
            border-radius: 14px !important;
          }

          .mylearna-pathway-step-card-header,
          .mylearna-pathway-step-status-row {
            align-items: flex-start !important;
            justify-content: flex-start !important;
          }

          .mylearna-pathway-step-title-block > div:nth-child(2) {
            display: none !important;
          }

          .mylearna-pathway-step-status-row {
            width: 100% !important;
          }

          .mylearna-pathway-step-status-row > * {
            min-height: 34px !important;
          }

          .mylearna-worksheet-action-card {
            padding: 12px !important;
            gap: 10px !important;
            box-shadow: none !important;
          }

          .mylearna-pathway-primary-action,
          .mylearna-pathway-primary-action > a {
            display: grid !important;
            width: 100% !important;
          }

          .mylearna-pathway-primary-action > a {
            min-height: 48px !important;
          }

          .mylearna-pathway-secondary-actions {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)) !important;
          }

          .mylearna-pathway-secondary-actions > a,
          .mylearna-pathway-secondary-actions > button {
            width: 100% !important;
            min-height: 44px !important;
          }

          .mylearna-pathway-guidance-desktop {
            display: none !important;
          }

          .mylearna-pathway-guidance-mobile {
            display: block !important;
            grid-column: 1 / -1;
          }

          .mylearna-pathway-guidance-mobile > summary {
            min-height: 42px;
            cursor: pointer;
            color: #1d4ed8;
            font-size: 14px;
            font-weight: 800;
          }

          .mylearna-pathways-hero-copy,
          .mylearna-pathways-subject-description,
          .mylearna-pathways-selected-strand-description {
            display: none !important;
          }

          .mylearna-pathways-selected-strand-card {
            padding: 12px !important;
          }

          .mylearna-pathways-current-focus {
            padding: 16px !important;
          }

          .mylearna-pathways-current-step-panel {
            padding: 14px !important;
            gap: 10px !important;
          }

          .mylearna-pathways-current-context {
            gap: 6px !important;
          }

          .mylearna-pathways-current-context > span:nth-child(even) {
            display: none !important;
          }

          .mylearna-pathways-selected-strand-card strong,
          .mylearna-pathway-step-title-block strong,
          .mylearna-pathways-current-step-panel strong,
          .mylearna-pathway-secondary-actions > a,
          .mylearna-pathway-primary-action > a {
            overflow-wrap: anywhere;
          }

          .mylearna-pathway-strand-option {
            min-height: 44px !important;
            width: 100% !important;
          }

          .mylearna-pathway-stage-summary {
            grid-template-columns: 1fr !important;
          }

          .mylearna-pathway-stage-tabs {
            margin-inline: -2px;
          }
        }
      `}</style>
      <div style={wrapStyle}>
        {showPathwaysSetupBanner ? (
          <section
            style={{
              ...cardStyle,
              border: "1px solid #fde68a",
              background: "#fffbeb",
              boxShadow: "0 8px 24px rgba(146,64,14,0.08)",
            }}
          >
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ ...eyebrowStyle, color: "#92400e" }}>Setup guidance</div>
              <h2 style={{ margin: 0, color: "#0f172a", fontSize: 22 }}>
                Complete your setup to receive personalised pathway recommendations
              </h2>
              <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
                Add {missingSetupSummary}
                {workspace.setupStatus.counts.breaks > 0 && missingLearningPeriodSetup
                  ? ". A break or holiday is saved, but regular pathway planning still needs a genuine learning period."
                  : " so MyLearna can recommend suitable steps and connect activities to your calendar."}
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {missingLearnerSetup ? (
                <Link href="/my-profile" style={buttonStyle}>
                  Add or choose a learner
                </Link>
              ) : null}
              {missingLearningYearSetup || missingLearningPeriodSetup ? (
                <Link href="/my-calendar" style={secondaryButtonStyle}>
                  Add a learning period
                </Link>
              ) : null}
              <a href="#pathways-map" style={secondaryButtonStyle}>
                Continue exploring
              </a>
            </div>
          </section>
        ) : null}

        <section
          data-guidance-id="pathways-current-step"
          className="mylearna-pathways-current-focus"
          style={{
            ...cardStyle,
            padding: "clamp(20px, 3vw, 30px)",
            border: selectedPlacementEvidenceProgressMeta
              ? `1px solid ${selectedPlacementEvidenceProgressMeta.border}`
              : selectedPlacementStep
              ? "1px solid #D9D0FF"
              : cardStyle.border,
            background: selectedPlacementEvidenceProgressMeta
              ? selectedPlacementEvidenceProgressMeta.fill
              : selectedPlacementStep
              ? "linear-gradient(135deg, #FFFFFF 0%, #F7F3FF 100%)"
              : "#ffffff",
            boxShadow: selectedPlacementEvidenceProgressMeta
              ? "0 14px 34px rgba(23,32,75,0.08)"
              : selectedPlacementStep
              ? "0 14px 34px rgba(108,77,246,0.10)"
              : cardStyle.boxShadow,
          }}
        >
          {workspace.loading ? (
            <div style={{ display: "grid", gap: 10 }}>
              <div style={eyebrowStyle}>Pathway starting point</div>
              <h2 style={{ margin: 0, color: "#0f172a", fontSize: 24 }}>
                Loading learner details...
              </h2>
              <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
                We&apos;re checking your family workspace before choosing a pathway view.
              </p>
            </div>
          ) : !selectedLearner ? (
            <div style={{ display: "grid", gap: 10 }}>
              <div style={eyebrowStyle}>Pathway starting point</div>
              <h2 style={{ margin: 0, color: "#0f172a", fontSize: 24 }}>
                Choose a learner to begin
              </h2>
              <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
                Add or choose a learner before finding a pathway starting point.
              </p>
              <div>
                <Link href="/my-profile" style={secondaryButtonStyle}>
                  Open My Profile
                </Link>
              </div>
            </div>
          ) : selectedPlacementStep ? (
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ ...eyebrowStyle, textTransform: "none", letterSpacing: 0 }}>
                  Current learning
                </div>
                <h1 style={{ margin: 0, color: "#17204B", fontSize: "clamp(26px, 4vw, 32px)", lineHeight: 1.1, fontWeight: 650 }}>
                  My Pathways
                </h1>
                <p className="mylearna-pathways-hero-copy" style={{ margin: 0, color: "#5B6478", lineHeight: 1.5, maxWidth: 760 }}>
                  See the current focus first, then use the recommended next action.
                </p>
              </div>
              <div
                aria-label="Curriculum context"
                className="mylearna-pathways-current-context"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                {hasMultipleLearners ? (
                  <label
                    htmlFor="pathways-current-learner-selector"
                    style={{
                      ...curriculumChipStyle,
                      color: "#17204B",
                      background: "#ffffff",
                      borderColor: "#E7EAF2",
                      padding: "4px 8px",
                    }}
                  >
                    <span style={{ color: "#5B6478", fontSize: 12 }}>Learner</span>
                    <select
                      id="pathways-current-learner-selector"
                      aria-label="Viewing pathways for"
                      value={selectedLearnerId}
                      onChange={(event) => handleSelectPathwaysLearner(event.target.value)}
                      style={{
                        border: 0,
                        background: "transparent",
                        color: "#17204B",
                        fontSize: 13,
                        fontWeight: 750,
                        padding: "2px 18px 2px 2px",
                        minHeight: 44,
                        cursor: "pointer",
                      }}
                    >
                      {learnerOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <span style={{ ...curriculumChipStyle, color: "#17204B", background: "#ffffff", borderColor: "#E7EAF2" }}>
                    {selectedLearnerLabel}
                  </span>
                )}
                <span style={{ color: "#94a3b8", fontSize: 13 }}>/</span>
                <label
                  htmlFor="pathways-current-subject-selector"
                  style={{
                    ...curriculumChipStyle,
                    color: "#6C4DF6",
                    background: "#F2EDFF",
                    borderColor: "#D9D0FF",
                    padding: "5px 8px",
                  }}
                >
                  <span style={{ color: "#5B6478", fontSize: 12 }}>Subject</span>
                  <select
                    id="pathways-current-subject-selector"
                    aria-label="Pathways subject"
                    value={selectedSubjectKey}
                    onChange={(event) =>
                      handleSelectSubject(event.target.value as PathwaySubjectKey)
                    }
                    style={{
                      border: 0,
                      background: "transparent",
                      color: "#6C4DF6",
                      fontSize: 13,
                      fontWeight: 750,
                      padding: "2px 18px 2px 2px",
                      minHeight: 32,
                      cursor: "pointer",
                    }}
                  >
                    <optgroup label="Active">
                      {LIVE_PATHWAY_SUBJECTS.map((subject) => (
                        <option key={subject.key} value={subject.key}>
                          {subject.title}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="In development">
                      {IN_DEVELOPMENT_PATHWAY_SUBJECT_OPTIONS.map((option) => (
                        <option
                          key={option.subject.key}
                          value={option.subject.key}
                          disabled
                          aria-label={option.screenReaderLabel}
                        >
                          {option.customerLabel}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
                <span style={{ color: "#94a3b8", fontSize: 13 }}>/</span>
                <span style={curriculumChipStyle}>
                  {selectedPlacementStep.strandTitle || selectedSubjectWorkspace?.title || "Selected strand"}
                </span>
                <span style={{ color: "#94a3b8", fontSize: 13 }}>/</span>
                <span style={curriculumChipStyle}>
                  {selectedPlacementStageTitle}
                </span>
                <span style={{ color: "#94a3b8", fontSize: 13 }}>/</span>
                <span style={{ ...curriculumChipStyle, color: "#5B6478" }}>
                  Step {selectedPlacementStep.legacyStepNumber || selectedPlacementStep.stepOrder || selectedPlacementStep.stepKey}
                </span>
              </div>
              <div
                className="mylearna-pathways-current-step-panel"
                style={{
                  border: "1px solid #D9D0FF",
                  borderRadius: 22,
                  background: "linear-gradient(145deg, #FFFFFF 0%, #F2EDFF 100%)",
                  padding: "clamp(18px, 3vw, 26px)",
                  display: "grid",
                  gap: 14,
                  boxShadow: "0 14px 34px rgba(108,77,246,0.10)",
                }}
              >
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{ ...curriculumChipStyle, borderColor: "#D9D0FF", background: "#ffffff", color: "#6C4DF6" }}>
                    Current step
                  </span>
                  <span style={{ ...curriculumChipStyle, color: "#5B6478" }}>
                    {selectedPlacementProgressStory?.currentProgress || "Not checked yet"}
                  </span>
                </div>
                <strong style={{ color: "#17204B", fontSize: "clamp(22px, 3vw, 28px)", lineHeight: 1.15, fontWeight: 650 }}>
                  {selectedPlacementStep.stepTitle}
                </strong>
                <p className="mylearna-pathways-hero-copy" style={{ margin: 0, color: "#5B6478", lineHeight: 1.55, maxWidth: 860 }}>
                  {selectedPlacementStep.stepDescription}
                </p>
                <StudioLink view="observe" learner={selectedLearnerId} goal={selectedPlacementStep.id}/>
                <CleanPathwayStepActionRow
                  captureHref={selectedPlacementCaptureHref}
                  practiceHref={selectedPlacementPracticeHref}
                  assessmentHref={selectedPlacementAssessmentHref}
                  planHref={selectedPlacementPlanHref}
                  nextStepHref={selectedPlacementComplete ? selectedPlacementNextStepHref : ""}
                  autoCheckStatus={selectedPlacementProgressStory?.latestCheck?.factualStatus || null}
                  parentProgress={selectedPlacementProgressStory?.currentProgress || "Not checked yet"}
                  emphasizePrimary
                  familyId={workspace.profile?.id || ""}
                  learnerId={selectedLearnerId}
                  subjectKey={selectedPlacementStep.subjectKey}
                  subjectTitle={selectedPlacementStep.subjectTitle || selectedSubject.title}
                  strandKey={selectedPlacementStep.strandKey}
                  strandTitle={selectedPlacementStep.strandTitle || selectedSubjectWorkspace?.title}
                  stageKey={selectedPlacementStep.stageKey}
                  stageTitle={selectedPlacementStageTitle || undefined}
                  pathwayStepId={selectedPlacementStep.id}
                  stepKey={selectedPlacementStep.stepKey}
                  stepTitle={selectedPlacementStep.stepTitle}
                  confidenceStatusLabel={
                    selectedPlacementUnifiedState?.assessmentConfidence || "Not assessed yet"
                  }
                  isExactStepContext={selectedPlacementExactStepContext}
                  worksheetResource={selectedPlacementWorksheet}
                  latestEvidenceEntry={selectedPlacementLatestEvidenceEntry}
                  manualComplete={selectedPlacementComplete}
                  onDeck={Boolean(selectedPlacementOnDeckItem)}
                  onDeckBusy={onDeckBusyStepId === selectedPlacementStep.id}
                  onDeckUnavailable={!workspace.profile || !selectedLearnerId}
                  onManualCompletionChange={(completed) =>
                    handleManualCompletionChange(selectedPlacementStep.id, completed)
                  }
                  onPutOnDeck={
                    selectedPlacementOnDeckItem
                      ? undefined
                      : () => void handlePutStepOnDeck(selectedPlacementStep)
                  }
                  onRemoveFromDeck={
                    selectedPlacementOnDeckItem
                      ? () =>
                          void handleRemoveStepFromDeck(
                            selectedPlacementOnDeckItem.id,
                            selectedPlacementStep,
                          )
                      : undefined
                  }
                  onActionSelected={(action) => {
                    if (action === "worksheet") {
                      markSelectedWorksheetOpened();
                      return;
                    }
                    markSelectedPathwayInteraction();
                  }}
                />
                {selectedPlacementEvidenceProgressMeta ||
                selectedPlacementUnifiedState?.linkedEvidenceCount ||
                selectedPlacementEvidenceDate ||
                selectedPlacementHasEvidenceAttachment ||
                selectedPlacementLatestEvidenceEntry?.includeInPortfolio ||
                selectedPlacementLatestEvidenceEntry?.includeInReport ? (
                  <details
                    className="mylearna-pathways-current-evidence-detail"
                    style={{
                      border: "1px solid #E7EAF2",
                      borderRadius: 14,
                      background: "#ffffff",
                      padding: "8px 10px",
                    }}
                  >
                    <summary style={{ cursor: "pointer", color: "#5B6478", fontSize: 13, fontWeight: 600 }}>
                      Evidence and record details
                    </summary>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                      {selectedPlacementEvidenceProgressMeta ? (
                        <span
                          style={{
                            ...curriculumChipStyle,
                            borderColor: selectedPlacementEvidenceProgressMeta.border,
                            background: "#ffffff",
                            color: selectedPlacementEvidenceProgressMeta.text,
                          }}
                        >
                          Evidence status: {selectedPlacementEvidenceProgressMeta.label}
                        </span>
                      ) : null}
                      {selectedPlacementUnifiedState?.linkedEvidenceCount ? (
                        <span
                          style={{
                            ...curriculumChipStyle,
                            borderColor: selectedPlacementEvidenceProgressMeta?.border || "#bfdbfe",
                            background: "#ffffff",
                            color: selectedPlacementEvidenceProgressMeta?.text || "#1d4ed8",
                          }}
                        >
                          Evidence attached
                        </span>
                      ) : null}
                      {selectedPlacementEvidenceDate ? (
                        <span
                          style={{
                            ...curriculumChipStyle,
                            borderColor: "#e2e8f0",
                            background: "#ffffff",
                            color: "#475569",
                          }}
                        >
                          Saved {selectedPlacementEvidenceDate}
                        </span>
                      ) : null}
                      {selectedPlacementHasEvidenceAttachment ? (
                        <span
                          style={{
                            ...curriculumChipStyle,
                            borderColor: "#ccfbf1",
                            background: "#f0fdfa",
                            color: "#0f766e",
                          }}
                        >
                          Photo attached
                        </span>
                      ) : null}
                      {selectedPlacementLatestEvidenceEntry?.includeInPortfolio ? (
                        <span
                          style={{
                            ...curriculumChipStyle,
                            borderColor: "#dbeafe",
                            background: "#eff6ff",
                            color: "#1d4ed8",
                          }}
                        >
                          Portfolio
                        </span>
                      ) : null}
                      {selectedPlacementLatestEvidenceEntry?.includeInReport ? (
                        <span
                          style={{
                            ...curriculumChipStyle,
                            borderColor: "#ddd6fe",
                            background: "#f5f3ff",
                            color: "#6d28d9",
                          }}
                        >
                          Reports
                        </span>
                      ) : null}
                    </div>
                  </details>
                ) : null}
                {selectedPlacementWorksheet &&
                worksheetOpenedForStepId ===
                  (selectedPlacementStep.stepKey ||
                    selectedPlacementStep.legacyStepNumber ||
                    selectedPlacementStep.stepTitle) ? (
                  <div
                    style={{
                      border: "1px solid #bfdbfe",
                      borderRadius: 999,
                      background: "#eff6ff",
                      color: "#1d4ed8",
                      padding: "8px 12px",
                      fontSize: 13,
                      fontWeight: 800,
                      width: "fit-content",
                    }}
                  >
                    Worksheet opened. Next: add completed work.
                  </div>
                ) : null}
              </div>
              <div style={{ display: "grid", gap: 10 }} aria-label="Step adjustment actions">
                <details style={{ border: "1px solid #E7EAF2", borderRadius: 14, background: "#ffffff", padding: "8px 10px" }}>
                  <summary style={{ cursor: "pointer", color: "#5B6478", fontSize: 13, fontWeight: 600 }}>
                    Adjust this step
                  </summary>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
                <button
                  type="button"
                  disabled={!nextPlacementStep}
                  onClick={() => updateCurrentPathwayStep(nextPlacementStep, "moved_forward")}
                  style={{
                    ...secondaryButtonStyle,
                    opacity: nextPlacementStep ? 1 : 0.55,
                  }}
                >
                  Too easy - move forward
                </button>
                <button
                  type="button"
                  disabled={!previousPlacementStep}
                  onClick={() => updateCurrentPathwayStep(previousPlacementStep, "moved_back")}
                  style={{
                    ...secondaryButtonStyle,
                    opacity: previousPlacementStep ? 1 : 0.55,
                  }}
                >
                  Too hard - try an earlier step
                </button>
                <Link
                  href={manualPlacementEntryHref}
                  onClick={markSelectedPathwayInteraction}
                  style={secondaryButtonStyle}
                >
                  Choose a different step
                </Link>
                  </div>
                </details>
              </div>
              {!nextPlacementStep && selectedPlacementStepIndex >= 0 ? (
                <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>
                  You&apos;re at the end of this strand for now.
                </p>
              ) : null}
              {!previousPlacementStep && selectedPlacementStepIndex >= 0 ? (
                <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>
                  This is the first step in this strand.
                </p>
              ) : null}
            </div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              <div style={eyebrowStyle}>Pathway starting point</div>
              <h2 style={{ margin: 0, color: "#0f172a", fontSize: 24 }}>
                Choose a starting point for {selectedLearnerLabel}
              </h2>
              <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
                Choose a focus and MyLearna will suggest a calm starting step.
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link href={placementEntryHref} style={buttonStyle}>
                  Choose a starting point
                </Link>
                <Link href={manualPlacementEntryHref} style={secondaryButtonStyle}>
                  Choose manually
                </Link>
              </div>
            </div>
          )}
        </section>

        <CleanFirstRunSetupGate currentStep="pathways" />

        <details
          id="pathways-map"
          className="mylearna-pathways-explorer"
          open={pathwayExplorerForcedOpen || pathwayExplorerOpen}
          onToggle={(event) => setPathwayExplorerOpen(event.currentTarget.open)}
          style={{
            ...cardStyle,
            padding: 16,
            background:
              "linear-gradient(180deg, rgba(248,251,255,1) 0%, rgba(255,255,255,1) 100%)",
          }}
        >
          <summary
            style={{
              cursor: "pointer",
              color: "#0f172a",
              fontSize: 17,
              fontWeight: 800,
              lineHeight: 1.4,
            }}
          >
            Explore pathway
            <span
              style={{
                display: "block",
                color: "#64748b",
                fontSize: 13,
                fontWeight: 600,
                marginTop: 3,
              }}
            >
              Browse subjects, strands, stages and all learning steps.
            </span>
          </summary>

          <div style={{ display: "grid", gap: 16, marginTop: 12 }}>
          <div
            data-guidance-id="pathways-context-summary"
            style={{
              border: "1px solid #E7EAF2",
              borderRadius: 16,
              background: "#ffffff",
              padding: 10,
            }}
          >
          <div style={{ display: "grid", gap: 8 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 14,
                alignItems: "flex-start",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "grid", gap: 8, maxWidth: 720 }}>
                <div style={eyebrowStyle}>Status</div>
                <h1 style={{ margin: 0, fontSize: 24, color: "#0f172a" }}>{pathwaysHeading}</h1>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <span
                  style={{
                    border: "1px solid #bfdbfe",
                    background: "#ffffff",
                    color: "#1d4ed8",
                    borderRadius: 999,
                    padding: "5px 8px",
                    fontSize: 12,
                    fontWeight: 700,
                    lineHeight: 1.4,
                  }}
                >
                  Pathway map
                </span>
                <Link href="/my-settings" style={{ ...secondaryButtonStyle, padding: "7px 10px", fontSize: 12 }}>
                  My Settings
                </Link>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gap: 0,
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                borderTop: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  padding: "8px 10px 4px 0",
                  display: "grid",
                  gap: 4,
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <div style={eyebrowStyle}>Selected learner</div>
                {workspace.loading ? (
                  <div style={{ color: "#475569", lineHeight: 1.6 }}>
                    Loading learner details...
                  </div>
                ) : selectedLearner ? (
                  <>
                    <strong style={{ color: "#0f172a", fontSize: 16 }}>
                      {selectedLearnerLabel}
                    </strong>
                    <div style={{ color: "#64748b", lineHeight: 1.5 }}>
                      {hasMultipleLearners ? "Change learner above." : "Current learner"}
                    </div>
                  </>
                ) : (
                  <>
                    <strong style={{ color: "#0f172a" }}>
                      Add a learner before building a pathway view.
                    </strong>
                    <div style={{ color: "#475569", lineHeight: 1.6 }}>
                      You can still explore the pathway map while learner details are
                      being set up.
                    </div>
                    <div>
                      <Link href="/my-profile" style={secondaryButtonStyle}>
                        Open My Profile
                      </Link>
                    </div>
                  </>
                )}
              </div>

              <div
                style={{
                  padding: "8px 10px 4px",
                  display: "grid",
                  gap: 4,
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <div style={eyebrowStyle}>Current view</div>
                <strong style={{ color: "#0f172a", fontSize: 15 }}>
                  {topSnapshotTitle}
                </strong>
                <div style={{ color: "#64748b", fontSize: 13, lineHeight: 1.4 }}>
                  {selectedSubjectSupportsDetailedPathways
                    ? topSnapshotStagePrefix
                    : "Current status: "}
                  <strong style={{ color: "#0f172a" }}>
                    {selectedSubjectSupportsDetailedPathways
                      ? topSnapshotStageLabel
                      : selectedSubjectStatusLabel}
                  </strong>
                </div>
                {!selectedSubjectSupportsDetailedPathways ? (
                  <div style={{ color: "#64748b", fontSize: 13, lineHeight: 1.4 }}>
                    {selectedSubjectSummaryHelper}
                  </div>
                ) : null}
              </div>

              <div
                style={{
                  padding: "8px 10px 4px",
                  display: "grid",
                  gap: 4,
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <div style={eyebrowStyle}>Recent learning</div>
                <strong style={{ color: "#0f172a", fontSize: 14 }}>
                  {currentStageEvidenceCount
                    ? `${currentStageEvidenceCount} example${
                        currentStageEvidenceCount === 1 ? "" : "s"
                      } added`
                    : "No learning records yet"}
                </strong>
                <div style={{ color: "#64748b", fontSize: 13, lineHeight: 1.4 }}>
                  Use the worksheet or My Capture when ready.
                </div>
              </div>

              <div
                style={{
                  padding: "8px 0 4px 10px",
                  display: "grid",
                  gap: 4,
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <div style={eyebrowStyle}>Next action</div>
                <strong style={{ color: "#0f172a" }}>{topSnapshotNextAction}</strong>
                <div style={{ color: "#475569", fontSize: 13, lineHeight: 1.4 }}>
                  {selectedStrandIsActive
                    ? "Start with the step above."
                    : "Choose a strand below."}
                </div>
              </div>
            </div>
          </div>
          </div>

        <details
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 12,
            background: "#ffffff",
            padding: "8px 10px",
          }}
        >
          <summary style={{ cursor: "pointer", color: "#334155", fontSize: 13, fontWeight: 800 }}>
            Feedback
          </summary>
          <div style={{ marginTop: 10 }}>
            <CleanFeedbackPrompt pageName="My Pathways" />
          </div>
        </details>

        {showPathwayEvidenceUpdatedBanner ? (
          <section
            className="mylearna-pathway-return-banner"
            style={{
              border: "1px solid #bbf7d0",
              borderRadius: 16,
              background: "#f0fdf4",
              padding: "12px 14px",
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "grid", gap: 3 }}>
              <strong style={{ color: "#166534", fontSize: 15 }}>
                Step updated from your latest completed work
              </strong>
              <span style={{ color: "#166534", fontSize: 13 }}>
                The step card now uses the newest saved progress.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.delete("latestEvidenceId");
                params.delete("source");
                const nextQuery = params.toString();
                router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname);
              }}
              style={{ ...secondaryButtonStyle, minHeight: 38, padding: "7px 10px" }}
            >
              Dismiss
            </button>
          </section>
        ) : null}

        {selectedSubjectSupportsDetailedPathways ? (
          <>
            <section className="mylearna-pathways-selected-strand-card" style={cardStyle}>
              <div style={{ display: "grid", gap: 10 }}>
                {selectedStrandIsActive && !strandSelectorExpanded ? (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "grid", gap: 5, minWidth: 0 }}>
                      <div style={eyebrowStyle}>Selected strand</div>
                      <strong style={{ color: "#0f172a", fontSize: 20 }}>
                        {selectedSubjectDomain.title}
                      </strong>
                      <div className="mylearna-pathways-selected-strand-description" style={{ color: "#64748b", lineHeight: 1.5 }}>
                        {selectedSubjectDomain.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStrandSelectorExpanded(true)}
                      style={secondaryButtonStyle}
                    >
                      Change strand
                    </button>
                  </div>
                ) : (
                  <>
                    <details>
                      <summary
                        style={{
                          cursor: "pointer",
                          color: "#0f172a",
                          fontWeight: 800,
                          lineHeight: 1.5,
                        }}
                      >
                        {selectedDetailedSubjectConfig?.overviewTitle}
                      </summary>
                      <div style={{ display: "grid", gap: 8, marginTop: 10, maxWidth: 760 }}>
                        <div style={eyebrowStyle}>
                          {selectedDetailedSubjectConfig?.overviewEyebrow}
                        </div>
                        <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
                          {selectedDetailedSubjectConfig?.overviewDescription}
                        </p>
                        <p style={{ margin: 0, color: "#64748b", lineHeight: 1.5 }}>
                          {selectedDetailedSubjectConfig?.overviewHelper}
                        </p>
                      </div>
                    </details>

                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        alignItems: "stretch",
                      }}
                    >
                      {selectedSubjectDomainCards.map((domain) => {
                        const detailed = domain.status !== "coming-later";
                        const firstDetailed = domain.status === "first-detailed";
                        const selected =
                          hasExplicitStrandSelection && domain.key === selectedStrandKey;

                        return (
                          <button
                            key={domain.key}
                            type="button"
                            className="mylearna-pathway-strand-option"
                            onClick={() => handleSelectSubjectStrand(domain.key)}
                            aria-pressed={selected}
                            style={{
                              border: selected
                                ? "1px solid #3b82f6"
                                : detailed
                                  ? "1px solid #93c5fd"
                                  : "1px solid #e2e8f0",
                              borderRadius: 12,
                              background: selected ? "#eff6ff" : detailed ? "#f8fbff" : "#ffffff",
                              padding: "9px 11px",
                              display: "flex",
                              gap: 8,
                              alignItems: "center",
                              justifyContent: "space-between",
                              width: "auto",
                              minWidth: "min(100%, 180px)",
                              textAlign: "left",
                              cursor: "pointer",
                              boxShadow: selected
                                ? "0 8px 18px rgba(59,130,246,0.12)"
                                : detailed
                                  ? "0 5px 14px rgba(59,130,246,0.06)"
                                  : "0 3px 10px rgba(15,23,42,0.03)",
                              transition:
                                "background 140ms ease, border-color 140ms ease, box-shadow 140ms ease",
                            }}
                          >
                            <strong style={{ color: "#0f172a", fontSize: 13, minWidth: 0 }}>
                              {domain.title}
                            </strong>
                            <span
                              style={{
                                border: selected
                                  ? "1px solid #93c5fd"
                                  : detailed
                                    ? "1px solid #bfdbfe"
                                    : "1px solid #e2e8f0",
                                background: selected
                                  ? "#ffffff"
                                  : detailed
                                    ? "#eff6ff"
                                    : "#f8fafc",
                                color: detailed ? "#1d4ed8" : "#64748b",
                                borderRadius: 999,
                                padding: "4px 7px",
                                fontSize: 11,
                                fontWeight: 800,
                                whiteSpace: "nowrap",
                              }}
                            >
                              {selected
                                ? "Selected"
                                : firstDetailed
                                  ? "Detailed"
                                  : detailed
                                    ? "Open"
                                    : "Soon"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </section>

            {selectedStrandIsActive ? (
              <section
                ref={pathwayDetailWorkspaceRef}
                tabIndex={-1}
                style={{ ...cardStyle, scrollMarginTop: 24, outline: "none" }}
              >
                {selectedSubjectWorkspace ? (
                <MathematicsStrandWorkspaceShell
                  eyebrow="Selected strand"
                  title={selectedSubjectWorkspace.title}
                  subtitle={selectedSubjectWorkspace.subtitle}
                  relationshipTitle={selectedSubjectWorkspace.relationshipTitle}
                  relationshipCopy={selectedSubjectWorkspace.relationshipCopy}
                  summaryCards={[
                    {
                      label: "Step band",
                      value: currentLearningZoneStageTitle,
                      helper: "A pathway map label, not a grade judgement.",
                    },
                    {
                      label: "Secure steps",
                      value: String(selectedWorkspaceSnapshot?.secure || 0),
                      valueColor: "#166534",
                    },
                    {
                      label: "Evidence examples",
                      value: String(currentStageEvidenceCount),
                      valueColor: "#1d4ed8",
                    },
                    {
                      label: "Other steps",
                      value: String(selectedWorkspaceSnapshot?.notStarted || 0),
                      valueColor: "#64748b",
                    },
                  ]}
                  supportCards={[
                    {
                      title: "Portfolio support",
                      items: selectedSubjectWorkspace.portfolioSupport,
                    },
                    {
                      title: "Reporting support",
                      items: selectedSubjectWorkspace.reportingSupport,
                    },
                    {
                      title: "What comes next",
                      items: [
                        selectedWorkspaceCurrentStage
                          ? `Current focus: ${currentLearningZoneStageTitle}.`
                          : "Current pathway focus will show here.",
                        selectedSubjectWorkspace.stages[selectedWorkspaceStageIndex + 1]
                          ? `Next progression: ${getRegionalStageLabel(
                              selectedSubjectWorkspace.stages[selectedWorkspaceStageIndex + 1]?.key || "",
                              regionalStageContext,
                              selectedSubjectWorkspace.stages[selectedWorkspaceStageIndex + 1]?.title,
                            )}`
                          : "This selected stage is currently the latest detailed progression in this strand.",
                      ],
                    },
                  ]}
                >
                  {canPreviewMathsStartingPoint &&
                  selectedSubjectKey === "mathematics" &&
                  MATHS_STARTING_POINT_STRANDS.has(selectedSubjectWorkspace.key) &&
                  selectedLearner ? (
                    <section
                      style={{
                        border: "1px solid #CFE3D5",
                        borderRadius: 16,
                        background: "#F7FCF8",
                        padding: "14px 16px",
                        display: "grid",
                        gap: 8,
                      }}
                    >
                      <div style={eyebrowStyle}>Staff preview · Number & Operations starting point</div>
                      <strong style={{ color: "#17204B", fontSize: 18 }}>
                        Not sure where to begin?
                      </strong>
                      <span style={{ color: "#4B5563", lineHeight: 1.55, fontSize: 14 }}>
                        Use a focused 6–11 question check for one area, or the full
                        five-area picture when you need a broader starting point for{" "}
                        {selectedLearnerLabel}. The full check uses 30–55 questions
                        and can be paused between areas.
                      </span>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {(MATHS_STARTING_POINT_FOCUSED_AREAS[
                          selectedSubjectWorkspace.key
                        ] || []).map((focus) => (
                          <Link
                            key={focus.area}
                            href={`/assessments/maths-starting-point?${new URLSearchParams({
                              learnerId: selectedLearner.id,
                              area: focus.area,
                            }).toString()}`}
                            style={{ ...buttonStyle, width: "fit-content" }}
                          >
                            {focus.label}
                          </Link>
                        ))}
                        <Link
                          href={`/assessments/maths-starting-point?${new URLSearchParams({
                            learnerId: selectedLearner.id,
                          }).toString()}`}
                          style={{ ...secondaryButtonStyle, width: "fit-content" }}
                        >
                          Full five-area picture
                        </Link>
                      </div>
                    </section>
                  ) : null}

                  {numberPathwayRevealGroups ? (
                    <NumberPathwayRevealPanel
                      groups={numberPathwayRevealGroups}
                      learnerLabel={selectedLearnerLabel}
                      learnerId={selectedLearner?.id || ""}
                      returnPath={pathname}
                      strandTitle={selectedSubjectWorkspace.title}
                    />
                  ) : null}

                  <PathwayStageJourney
                    strand={selectedSubjectWorkspace}
                    activeStage={selectedWorkspaceActiveStage}
                    activeStageIndex={selectedWorkspaceActiveStageIndex}
                    currentStageIndex={selectedWorkspaceStageIndex}
                    unifiedPathwayStepStateIndex={unifiedPathwayStepStateIndex}
                    assessmentAttempts={assessmentAttempts}
                    selectedSubjectKey={selectedSubject.key}
                    selectedSubjectTitle={selectedSubject.title}
                    familyId={workspace.profile?.id || ""}
                    selectedLearnerId={selectedLearner?.id || ""}
                    returnPath={pathname}
                    capturePathBase={capturePathBase}
                    worksheetFilter={worksheetFilter}
                    onWorksheetFilterChange={setWorksheetFilter}
                    densityMode={densityMode}
                    onDensityModeChange={setDensityMode}
                    expandedStepId={expandedStepId}
                    onExpandedStepChange={setExpandedStepId}
                    regionalStageContext={regionalStageContext}
                    manualCompletions={manualCompletions}
                    onDeckItems={onDeckItems}
                    onDeckBusyStepId={onDeckBusyStepId}
                    onManualCompletionChange={handleManualCompletionChange}
                    onPathwayProgressSaved={handlePathwayProgressSaved}
                    onPutStepOnDeck={handlePutStepOnDeck}
                    onRemoveStepFromDeck={handleRemoveStepFromDeck}
                    onActiveStageChange={handleSelectWorkspaceStage}
                  />
                </MathematicsStrandWorkspaceShell>
                ) : (
                  <PathwayComingLaterStrandSection domain={selectedSubjectDomain} />
                )}
              </section>
            ) : null}
            {onDeckMessage ? (
              <div
                role="status"
                style={{
                  color: onDeckMessage.includes("could not") ? "#b91c1c" : "#166534",
                  fontSize: 13,
                  fontWeight: 800,
                }}
              >
                {onDeckMessage}
              </div>
            ) : null}
          </>
        ) : null}

        <details style={helperCardStyle}>
          <summary style={{ cursor: "pointer", color: "#0f172a", fontWeight: 800 }}>
            Future planning support
          </summary>
          <p style={{ margin: "10px 0 0", color: "#475569", lineHeight: 1.6 }}>
            {selectedSubjectSupportsDetailedPathways
              ? "Later, MyLearna will help turn selected pathway steps into a simple learning plan that can be placed into My Calendar and My Day."
              : `${selectedSubject.title} pathways will later use the same subject -> strand -> stage -> step structure to support planning in My Calendar and My Day.`}
          </p>
        </details>
          </div>
        </details>
      </div>
    </div>
  );
}

function MathematicsStrandWorkspaceShell({
  eyebrow,
  title,
  subtitle,
  relationshipTitle,
  relationshipCopy,
  summaryCards,
  supportCards,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  relationshipTitle: string;
  relationshipCopy: string;
  summaryCards: Array<{
    label: string;
    value: string;
    helper?: string;
    valueColor?: string;
  }>;
  supportCards: Array<{
    title: string;
    items: string[];
  }>;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          alignItems: "center",
          flexWrap: "wrap",
          borderBottom: "1px solid #e2e8f0",
          paddingBottom: 8,
        }}
      >
        <div style={{ display: "grid", gap: 3, maxWidth: 760 }}>
          <div style={eyebrowStyle}>{eyebrow}</div>
          <h2 style={{ margin: 0, color: "#0f172a", fontSize: 20 }}>{title}</h2>
          <p style={{ margin: 0, color: "#64748b", fontSize: 13, lineHeight: 1.35 }}>
            {subtitle}
          </p>
        </div>

        <details style={{ flex: "0 1 260px", minWidth: 0 }}>
          <summary style={{ cursor: "pointer", color: "#334155", fontSize: 13, fontWeight: 800 }}>
            {relationshipTitle}
          </summary>
          <div style={{ color: "#475569", fontSize: 13, lineHeight: 1.45, marginTop: 6 }}>
            {relationshipCopy}
          </div>
        </details>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
          border: "1px solid #e2e8f0",
          borderRadius: 12,
          background: "#ffffff",
          padding: "8px 10px",
        }}
      >
        <span style={{ ...eyebrowStyle, marginRight: 2 }}>Progress summary</span>
        {summaryCards.map((card, index) => (
          <span
            key={`${card.label}-${index}`}
            title={card.helper || card.label}
            style={{
              border: "none",
              borderRadius: 999,
              background: card.valueColor ? "#f8fafc" : "transparent",
              color: card.valueColor || "#334155",
              padding: "3px 6px",
              display: "inline-flex",
              gap: 6,
              alignItems: "center",
              fontSize: 12,
              fontWeight: 800,
              lineHeight: 1.2,
            }}
          >
            <span style={{ color: "#64748b", fontWeight: 700 }}>{card.label}</span>
            <strong
              style={{
                color: card.valueColor || "#0f172a",
                fontSize: 12,
              }}
            >
              {card.value}
            </strong>
          </span>
        ))}
      </div>

      {children}

      <details
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: 12,
          background: "#ffffff",
          padding: "8px 10px",
        }}
      >
        <summary style={{ cursor: "pointer", color: "#0f172a", fontWeight: 800 }}>
          More pathway support
        </summary>
        <div
          style={{
            display: "grid",
            gap: 10,
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            marginTop: 10,
          }}
        >
          {supportCards.map((card) => (
            <section
              key={card.title}
              style={{
                borderTop: "1px solid #e2e8f0",
                paddingTop: 8,
                display: "grid",
                gap: 5,
              }}
            >
              <div style={eyebrowStyle}>{card.title}</div>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  color: "#475569",
                  lineHeight: 1.5,
                  display: "grid",
                  gap: 5,
                }}
              >
                {card.items.map((item) => (
                  <li key={`${card.title}-${item}`}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </details>
    </div>
  );
}

function getAutoCheckTone(status: string) {
  if (status === "Secure" || status === "Consolidating") {
    return {
      border: "#bbf7d0",
      background: "#f0fdf4",
      text: "#166534",
    };
  }

  if (status === "Developing") {
    return {
      border: "#fde68a",
      background: "#fffbeb",
      text: "#92400e",
    };
  }

  if (status === "Needs support") {
    return {
      border: "#fed7aa",
      background: "#fff7ed",
      text: "#c2410c",
    };
  }

  return {
    border: "#e2e8f0",
    background: "#ffffff",
    text: "#64748b",
  };
}

function NumberRevealStepCard({
  step,
  learnerId,
  returnPath,
  compact = false,
  primary = false,
}: {
  step: NumberPathwayRevealStep;
  learnerId: string;
  returnPath: string;
  compact?: boolean;
  primary?: boolean;
}) {
  const tone = getAutoCheckTone(step.autoCheck.status);
  const pathwayStepStrandKey = getStrandKeyFromPathwayStepId(step.pathwayStepId);
  const worksheetResource = getWorksheetResourceForPathwayStep({
    pathwayStepId: step.pathwayStepId,
    stepKey: step.stepKey,
    subjectKey: "mathematics",
    strandKey: pathwayStepStrandKey,
    stageKey: step.stageKey,
  });
  const displayedStageTitle = worksheetResource?.stageDisplay || step.stageTitle;
  const stepStrandKey = pathwayStepStrandKey;
  const stepReturnHref = buildPathwayStepReturnHref({
    pathname: returnPath,
    subjectKey: "mathematics",
    strandKey: stepStrandKey,
    stageKey: step.stageKey,
    pathwayStepId: step.pathwayStepId,
    stepKey: step.stepKey,
    learnerId,
    detailPanelId: `pathway-step-${stepStrandKey}-${step.stageKey}-${step.id}`,
  });
  const worksheetEvidenceHref = worksheetResource
    ? (() => {
        const captureBase = returnPath.startsWith("/clean-my-pathways")
          ? "/clean-my-capture"
          : "/my-capture";
        const params = buildPathwayCaptureSearchParams(
          {
            source: "my-pathways",
            subjectKey: "mathematics",
            subjectLabel: "Mathematics",
            pathwayKey: stepStrandKey,
            pathwayLabel: stepStrandKey,
            stageKey: step.stageKey,
            stageLabel: displayedStageTitle,
            pathwayStepId: step.pathwayStepId,
            stepKey: step.stepKey,
            stepNumber: String(getRevealStepDisplayNumber(step)),
            stepTitle: step.title,
            stepMeaning: step.title,
            skillFocus: step.title,
          },
          {
            learnerId: learnerId || null,
            learningAreaKey: "mathematics",
            learningAreaLabel: "Mathematics",
          },
        );
        return appendWorksheetEvidenceCaptureParams(
          `${captureBase}?${params.toString()}`,
          worksheetResource,
          stepReturnHref,
        );
      })()
    : "";

  return (
    <div
      className="mylearna-compact-pathway-row"
      style={{
        border: `1px solid ${primary ? tone.border : "#E7EAF2"}`,
        borderRadius: primary ? 16 : 14,
        background: "#ffffff",
        padding: primary ? 14 : "12px 14px",
        display: "grid",
        gridTemplateColumns: primary ? "1fr" : "minmax(0, 1fr) minmax(160px, auto)",
        alignItems: "center",
        gap: primary ? 10 : 14,
        opacity: compact && step.autoCheck.status !== "Not checked yet" ? 0.86 : 1,
        boxShadow: primary ? "0 8px 24px rgba(23,32,75,0.045)" : "0 3px 10px rgba(23,32,75,0.025)",
      }}
    >
      <div style={{ display: "grid", gap: primary ? 8 : 5, minWidth: 0 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span
            style={{
              border: "1px solid #dbeafe",
              background: "#eff6ff",
              color: "#1d4ed8",
              borderRadius: 999,
              padding: "3px 8px",
              fontSize: 11,
              fontWeight: 650,
            }}
          >
            Step {getRevealStepDisplayNumber(step)}
          </span>
          <span
            style={{
              border: `1px solid ${tone.border}`,
              background: tone.background,
              color: tone.text,
              borderRadius: 999,
              padding: "3px 8px",
              fontSize: 11,
              fontWeight: 650,
            }}
          >
            {step.autoCheck.status}
          </span>
        </div>
        <div
          style={{
            color: "#17204B",
            fontWeight: primary ? 650 : 600,
            lineHeight: 1.25,
            fontSize: primary ? "clamp(16px, 2vw, 20px)" : 15,
          }}
        >
          {step.title}
        </div>
        <div style={{ color: "#64748b", fontSize: 13, lineHeight: 1.4 }}>
          {displayedStageTitle}
          {step.alignment ? ` · ${step.alignment.bank.shortTitle}` : ""}
        </div>
      </div>
      {worksheetResource && primary ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            justifyContent: primary ? "flex-start" : "flex-end",
            alignItems: "center",
          }}
        >
          <Link
            href={worksheetEvidenceHref}
            style={{
              ...secondaryButtonStyle,
              width: "fit-content",
              minHeight: 34,
              padding: "7px 10px",
              fontSize: 13,
              cursor: "pointer",
            }}
            data-worksheet-evidence-action="add-completed-work"
          >
            Add to Portfolio
          </Link>
        </div>
      ) : worksheetResource ? (
        <div
          style={{
            justifySelf: primary ? "start" : "end",
            border: "1px solid #bbf7d0",
            borderRadius: 999,
            background: "#f0fdf4",
            color: "#166534",
            padding: "5px 8px",
            fontSize: 12,
            fontWeight: 750,
            lineHeight: 1.2,
          }}
          title={worksheetResource.fileName}
        >
          Worksheet ready
        </div>
      ) : (
        <div style={{ color: "#64748b", fontSize: 12, lineHeight: 1.45 }}>
          Open the full pathway card to add completed work for this step.
        </div>
      )}
      <style jsx global>{`
        .mylearna-pathway-guidance-mobile {
          display: none;
        }

        @media (max-width: 720px) {
          .mylearna-compact-pathway-row {
            grid-template-columns: 1fr !important;
          }

          .mylearna-compact-pathway-row > div:nth-child(2) {
            justify-content: flex-start !important;
          }

          .mylearna-pathway-step-card {
            padding: 10px !important;
            gap: 8px !important;
            border-radius: 14px !important;
          }

          .mylearna-pathway-step-card-header,
          .mylearna-pathway-step-status-row {
            align-items: flex-start !important;
            justify-content: flex-start !important;
          }

          .mylearna-pathway-step-title-block > div:nth-child(2) {
            display: none !important;
          }

          .mylearna-pathway-step-status-row {
            width: 100% !important;
          }

          .mylearna-pathway-step-status-row > * {
            min-height: 34px !important;
          }

          .mylearna-worksheet-action-card {
            padding: 12px !important;
            gap: 10px !important;
            box-shadow: none !important;
          }

          .mylearna-worksheet-action-copy span:last-child {
            display: none !important;
          }

          .mylearna-worksheet-action-buttons {
            display: grid !important;
            grid-template-columns: 1fr !important;
          }

          .mylearna-worksheet-action-buttons > a,
          .mylearna-worksheet-action-buttons > button {
            width: 100% !important;
            min-height: 46px !important;
          }

          .mylearna-pathway-guidance-desktop {
            display: none !important;
          }

          .mylearna-pathway-guidance-mobile {
            display: block !important;
            grid-column: 1 / -1;
          }

          .mylearna-pathway-guidance-mobile > summary {
            min-height: 42px;
            cursor: pointer;
            color: #1d4ed8;
            font-size: 14px;
            font-weight: 800;
          }
        }
      `}</style>
    </div>
  );
}

function NumberRevealStepList({
  steps,
  learnerId,
  returnPath,
  compact,
}: {
  steps: NumberPathwayRevealStep[];
  learnerId: string;
  returnPath: string;
  compact?: boolean;
}) {
  if (!steps.length) {
    return null;
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr",
        gap: 10,
      }}
    >
      {steps.map((step) => (
        <NumberRevealStepCard
          key={`${step.stageKey}-${step.id}`}
          step={step}
          learnerId={learnerId}
          returnPath={returnPath}
          compact={compact}
        />
      ))}
    </div>
  );
}

function PathwayStageJourney({
  strand,
  activeStage,
  activeStageIndex,
  currentStageIndex,
  unifiedPathwayStepStateIndex,
  assessmentAttempts,
  selectedSubjectKey,
  selectedSubjectTitle,
  familyId,
  selectedLearnerId,
  returnPath,
  capturePathBase,
  worksheetFilter,
  onWorksheetFilterChange,
  densityMode,
  onDensityModeChange,
  expandedStepId,
  onExpandedStepChange,
  regionalStageContext,
  manualCompletions,
  onDeckItems,
  onDeckBusyStepId,
  onManualCompletionChange,
  onPathwayProgressSaved,
  onPutStepOnDeck,
  onRemoveStepFromDeck,
  onActiveStageChange,
}: {
  strand: MathematicsDetailedStrandWorkspace;
  activeStage: MathematicsDetailedStrandStage | null;
  activeStageIndex: number;
  currentStageIndex: number;
  unifiedPathwayStepStateIndex: UnifiedPathwayStepStateIndex;
  assessmentAttempts: CleanAssessmentAttempt[];
  selectedSubjectKey: PathwaySubjectKey;
  selectedSubjectTitle: string;
  familyId: string;
  selectedLearnerId: string;
  returnPath: string;
  capturePathBase: string;
  worksheetFilter: PathwayWorksheetFilter;
  onWorksheetFilterChange: (filter: PathwayWorksheetFilter) => void;
  densityMode: PathwayDensityMode;
  onDensityModeChange: React.Dispatch<React.SetStateAction<PathwayDensityMode>>;
  expandedStepId: string | null;
  onExpandedStepChange: (stepId: string | null) => void;
  regionalStageContext: string | null;
  manualCompletions: ManualPathwayCompletionMap;
  onDeckItems: LearningQueueItem[];
  onDeckBusyStepId: string;
  onManualCompletionChange: (pathwayStepId: string, completed: boolean) => void;
  onPathwayProgressSaved: () => void;
  onPutStepOnDeck: (registryItem: PathwayStepRegistryItem) => void;
  onRemoveStepFromDeck: (
    queueItemId: string,
    registryItem: PathwayStepRegistryItem | null,
  ) => void;
  onActiveStageChange: (stageKey: string) => void;
}) {
  const activeStageTitle = activeStage
    ? getRegionalStageLabel(activeStage.key, regionalStageContext, activeStage.title)
    : "Choose a stage";
  const activeSummary =
    activeStage && activeStageIndex >= 0
      ? buildWorkspaceStageSummaryCounts(
          selectedSubjectKey,
          strand,
          activeStage,
          activeStageIndex,
          currentStageIndex,
          unifiedPathwayStepStateIndex,
        )
      : null;
  const completedCount = activeSummary ? activeSummary.secure : 0;
  const progressPercent =
    activeSummary && activeSummary.steps
      ? Math.round((completedCount / activeSummary.steps) * 100)
      : 0;
  const viewingCurrentStage = activeStageIndex === currentStageIndex;
  const viewedStagePrefix = viewingCurrentStage ? "Your current stage" : "Viewing stage";
  const viewedStageHelper = viewingCurrentStage
    ? "Choose one useful step, then let the pathway guide what comes next."
    : "Browsing this stage will not change the learner's current step or next step.";

  return (
    <div style={{ display: "grid", gap: 14 }} data-guidance-id="pathways-stage-flow">
      <section
        style={{
          border: "1px solid #E7EAF2",
          borderRadius: 18,
          background: "linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)",
          padding: "16px",
          display: "grid",
          gap: 12,
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(180px, auto)",
            gap: 14,
            alignItems: "center",
          }}
          className="mylearna-pathway-stage-summary"
        >
          <div style={{ display: "grid", gap: 5, minWidth: 0 }}>
            <div style={eyebrowStyle}>{viewedStagePrefix}</div>
            <h3 style={{ margin: 0, color: "#17204B", fontSize: "clamp(20px, 3vw, 25px)" }}>
              {activeStageTitle}
            </h3>
            <p style={{ margin: 0, color: "#64748b", fontSize: 14, lineHeight: 1.45 }}>
              {viewedStageHelper}
            </p>
          </div>
          <div
            aria-label={`${completedCount} of ${activeSummary?.steps || 0} steps complete`}
            style={{
              border: "1px solid #E7EAF2",
              borderRadius: 16,
              background: "#ffffff",
              padding: 12,
              display: "grid",
              gap: 8,
              minWidth: 180,
            }}
          >
            <strong style={{ color: "#0f172a", fontSize: 20 }}>{progressPercent}%</strong>
            <span style={{ color: "#64748b", fontSize: 12, fontWeight: 750 }}>
              {completedCount} of {activeSummary?.steps || 0} steps complete
            </span>
            <div
              aria-hidden="true"
              style={{
                height: 7,
                borderRadius: 999,
                background: "#e2e8f0",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${progressPercent}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: "#2F9D68",
                }}
              />
            </div>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Pathway stages"
          className="mylearna-pathway-stage-tabs"
          style={{
            display: "flex",
            gap: 8,
            overflowX: "auto",
            paddingBottom: 2,
          }}
        >
          {strand.stages.map((stage, stageIndex) => {
            const selected = activeStage?.key === stage.key;
            const tone = getPathwayStageTone(stageIndex, currentStageIndex);
            const stageTitle = getRegionalStageLabel(stage.key, regionalStageContext, stage.title);
            return (
              <button
                key={stage.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onActiveStageChange(stage.key)}
                style={{
                  border: selected ? `1px solid ${tone.border}` : "1px solid #E7EAF2",
                  background: selected ? tone.background : "#ffffff",
                  color: selected ? tone.text : "#334155",
                  borderRadius: 999,
                  padding: "9px 12px",
                  minHeight: 42,
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 800,
                }}
              >
                {stageIndex < currentStageIndex ? "✓ " : stageIndex === currentStageIndex ? "● " : "○ "}
                {stageTitle}
                {selected && !viewingCurrentStage ? " (viewing)" : ""}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <button
            type="button"
            onClick={() =>
              onDensityModeChange((current) => (current === "compact" ? "full" : "compact"))
            }
            style={{ ...secondaryButtonStyle, minHeight: 36, padding: "7px 11px", fontSize: 13 }}
          >
            {densityMode === "compact" ? "Compact cards" : "Full cards"}
          </button>
          {([
            ["all", "All steps"],
            ["with", "With worksheets"],
            ["missing", "Missing worksheets"],
          ] as const).map(([value, label]) => {
            const selected = worksheetFilter === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => onWorksheetFilterChange(value)}
                style={{
                  border: selected ? "1px solid #2F9D68" : "1px solid #E7EAF2",
                  background: selected ? "#f0fdfa" : "#ffffff",
                  color: selected ? "#166534" : "#334155",
                  borderRadius: 999,
                  minHeight: 36,
                  padding: "7px 11px",
                  fontSize: 13,
                  fontWeight: 750,
                  cursor: "pointer",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {activeStage ? (
        <DetailedMathematicsStageCard
          strand={strand}
          stage={activeStage}
          stageIndex={activeStageIndex}
          currentStageIndex={currentStageIndex}
          unifiedPathwayStepStateIndex={unifiedPathwayStepStateIndex}
          assessmentAttempts={assessmentAttempts}
          selectedSubjectKey={selectedSubjectKey}
          selectedSubjectTitle={selectedSubjectTitle}
          familyId={familyId}
          selectedLearnerId={selectedLearnerId}
          returnPath={returnPath}
          capturePathBase={capturePathBase}
          worksheetFilter={worksheetFilter}
          densityMode={densityMode}
          expandedStepId={expandedStepId}
          onExpandedStepChange={onExpandedStepChange}
          regionalStageContext={regionalStageContext}
                manualCompletions={manualCompletions}
                onDeckItems={onDeckItems}
                onDeckBusyStepId={onDeckBusyStepId}
                onManualCompletionChange={onManualCompletionChange}
                onPathwayProgressSaved={onPathwayProgressSaved}
                onPutStepOnDeck={onPutStepOnDeck}
                onRemoveStepFromDeck={onRemoveStepFromDeck}
              />
      ) : null}
    </div>
  );
}

function NumberRevealLazyStepSection({
  title,
  steps,
  learnerId,
  returnPath,
  compact,
}: {
  title: string;
  steps: NumberPathwayRevealStep[];
  learnerId: string;
  returnPath: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      style={{
        borderTop: "1px solid #E7EAF2",
        paddingTop: 10,
      }}
    >
      <summary style={{ cursor: "pointer", color: "#17204B", fontWeight: 600, fontSize: 14, lineHeight: 1.4 }}>
        {title} ({steps.length})
      </summary>
      {open ? (
        <div style={{ marginTop: 10 }}>
          <NumberRevealStepList
            steps={steps}
            learnerId={learnerId}
            returnPath={returnPath}
            compact={compact}
          />
        </div>
      ) : null}
    </details>
  );
}

function NumberPathwayRevealPanel({
  groups,
  learnerLabel,
  learnerId,
  returnPath,
  strandTitle,
}: {
  groups: NumberPathwayRevealGroups;
  learnerLabel: string;
  learnerId: string;
  returnPath: string;
  strandTitle: string;
}) {
  const starterSteps = groups.laterPathway.slice(0, 4);
  const currentStartStep = groups.currentLearningZone[0] ?? starterSteps[0] ?? null;
  const remainingCurrentFocusSteps = groups.currentLearningZone.filter(
    (step) => step.pathwayStepId !== currentStartStep?.pathwayStepId,
  );
  const remainingStarterSteps = starterSteps.filter(
    (step) => step.pathwayStepId !== currentStartStep?.pathwayStepId,
  );

  return (
    <section
      style={{
        border: "none",
        borderRadius: 0,
        background: "transparent",
        padding: 0,
        display: "grid",
        gap: 16,
      }}
    >
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div style={{ ...eyebrowStyle, textTransform: "none", letterSpacing: 0 }}>Pathway focus</div>
          <span
            style={{
              border: "1px solid #dbeafe",
              borderRadius: 999,
              background: "#eff6ff",
              color: "#1d4ed8",
              padding: "4px 8px",
              fontSize: 12,
              fontWeight: 650,
            }}
          >
            {getRevealFocusLabel(currentStartStep, groups)}
          </span>
        </div>
        <h3
          style={{
            margin: 0,
            color: "#0f172a",
            fontSize: "clamp(18px, 2vw, 21px)",
            fontWeight: 650,
          }}
        >
          {groups.hasSavedAttempts
            ? `${learnerLabel}'s next focus`
            : `Start with ${strandTitle}`}
        </h3>
      </div>

      {currentStartStep ? (
        <div
          style={{
            border: "1px solid #bfdbfe",
            borderRadius: 14,
            background: "linear-gradient(180deg, #f8fbff 0%, #ffffff 100%)",
            padding: 12,
          }}
        >
          <NumberRevealStepCard
            step={currentStartStep}
            learnerId={learnerId}
            returnPath={returnPath}
            primary
          />
        </div>
      ) : null}

      {groups.hasSavedAttempts ? (
        <>
          {groups.needsPolish.length ? (
            <section style={{ borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
              <div style={{ ...eyebrowStyle, textTransform: "none", letterSpacing: 0 }}>Needs polish</div>
              <div style={{ color: "#475569", fontSize: 13, lineHeight: 1.45, marginTop: 4 }}>
                Skills that may need another worksheet, resource, or evidence example.
              </div>
              <NumberRevealStepList
                steps={groups.needsPolish}
                learnerId={learnerId}
                returnPath={returnPath}
              />
            </section>
          ) : null}

          {remainingCurrentFocusSteps.length ? (
            <section style={{ borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
              <div style={{ ...eyebrowStyle, textTransform: "none", letterSpacing: 0 }}>Current focus</div>
              <div style={{ color: "#475569", fontSize: 13, lineHeight: 1.45, marginTop: 4 }}>
                Current focus and next steps.
              </div>
              <NumberRevealStepList
                steps={remainingCurrentFocusSteps}
                learnerId={learnerId}
                returnPath={returnPath}
              />
            </section>
          ) : null}

          {groups.secureHistory.length ? (
            <NumberRevealLazyStepSection
              title="Secure history"
              steps={groups.secureHistory}
              learnerId={learnerId}
              returnPath={returnPath}
              compact
            />
          ) : null}
          {groups.laterPathway.length ? (
            <NumberRevealLazyStepSection
              title="Later pathway"
              steps={groups.laterPathway}
              learnerId={learnerId}
              returnPath={returnPath}
              compact
            />
          ) : null}
        </>
      ) : (
        <section style={{ borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
          <div style={{ ...eyebrowStyle, textTransform: "none", letterSpacing: 0 }}>Start here</div>
          <div style={{ color: "#475569", fontSize: 13, lineHeight: 1.45, marginTop: 4 }}>
            Open the first useful step or use the pathway map.
          </div>
          {remainingStarterSteps.length ? (
            <NumberRevealStepList
              steps={remainingStarterSteps}
              learnerId={learnerId}
              returnPath={returnPath}
            />
          ) : null}
        </section>
      )}
    </section>
  );
}

function DetailedMathematicsStageCard({
  strand,
  stage,
  stageIndex,
  currentStageIndex,
  unifiedPathwayStepStateIndex,
  assessmentAttempts,
  selectedSubjectKey,
  selectedSubjectTitle,
  familyId,
  selectedLearnerId,
  returnPath,
  capturePathBase,
  worksheetFilter,
  densityMode,
  expandedStepId,
  onExpandedStepChange,
  regionalStageContext,
  manualCompletions,
  onDeckItems,
  onDeckBusyStepId,
  onManualCompletionChange,
  onPathwayProgressSaved,
  onPutStepOnDeck,
  onRemoveStepFromDeck,
}: {
  strand: MathematicsDetailedStrandWorkspace;
  stage: MathematicsDetailedStrandStage;
  stageIndex: number;
  currentStageIndex: number;
  unifiedPathwayStepStateIndex: UnifiedPathwayStepStateIndex;
  assessmentAttempts: CleanAssessmentAttempt[];
  selectedSubjectKey: PathwaySubjectKey;
  selectedSubjectTitle: string;
  familyId: string;
  selectedLearnerId: string;
  returnPath: string;
  capturePathBase: string;
  worksheetFilter: PathwayWorksheetFilter;
  densityMode: PathwayDensityMode;
  expandedStepId: string | null;
  onExpandedStepChange: (stepId: string | null) => void;
  regionalStageContext: string | null;
  manualCompletions: ManualPathwayCompletionMap;
  onDeckItems: LearningQueueItem[];
  onDeckBusyStepId: string;
  onManualCompletionChange: (pathwayStepId: string, completed: boolean) => void;
  onPathwayProgressSaved: () => void;
  onPutStepOnDeck: (registryItem: PathwayStepRegistryItem) => void;
  onRemoveStepFromDeck: (
    queueItemId: string,
    registryItem: PathwayStepRegistryItem | null,
  ) => void;
}) {
  const tone = getPathwayStageTone(stageIndex, currentStageIndex);
  const stageDisplayTitle = getRegionalStageLabel(
    stage.key,
    regionalStageContext,
    stage.title,
  );
  const stageRelationshipLabel =
    stageIndex === currentStageIndex
      ? "Currently working here"
      : stageIndex < currentStageIndex
        ? "Earlier stage"
        : "Later stage";
  const panelId = `${strand.key}-stage-${stage.key}`;
  const summary = buildWorkspaceStageSummaryCounts(
    selectedSubjectKey,
    strand,
    stage,
    stageIndex,
    currentStageIndex,
    unifiedPathwayStepStateIndex,
  );
  const summaryChips = [
    {
      key: "steps",
      label: `${stage.steps.length} steps`,
      border: "#e2e8f0",
      background: "#ffffff",
      color: "#475569",
    },
    summary.secure > 0
      ? {
          key: "secure",
          label: `${summary.secure} secure`,
          border: "#bbf7d0",
          background: "#ecfdf5",
          color: "#166534",
        }
      : null,
    summary.evidenceStarted > 0
      ? {
          key: "evidence",
          label: `${summary.evidenceStarted} evidence started`,
          border: "#bfdbfe",
          background: "#eff6ff",
          color: "#1d4ed8",
        }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    border: string;
    background: string;
    color: string;
  }>;
  const filteredSteps = stage.steps.filter((step) =>
    getStepPassesWorksheetFilter(
      getDetailedStepWorksheetResource({
        subjectKey: selectedSubjectKey,
        strand,
        stage,
        step,
      }),
      worksheetFilter,
    ),
  );

  return (
    <section
      style={{
        border: `1px solid ${tone.border}`,
        borderRadius: 18,
        background: "#ffffff",
        padding: 0,
        display: "grid",
        gap: 0,
        boxShadow: "0 8px 24px rgba(23,32,75,0.045)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: "100%",
          border: "none",
          background: "transparent",
          padding: "8px 10px",
          textAlign: "left",
          display: "grid",
          gap: 6,
          outlineOffset: 3,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "flex-start",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "grid", gap: 4, maxWidth: 760 }}>
            <span
              style={{
                color: tone.text,
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              {tone.badge}
            </span>
            <h3 style={{ margin: 0, color: "#0f172a", fontSize: 18 }}>
              {stageDisplayTitle}
            </h3>
          </div>

          <div style={{ color: tone.text, fontSize: 12, fontWeight: 800 }}>
            {stageRelationshipLabel}
          </div>
        </div>

        <div style={{ display: "grid", gap: 6 }}>
          <div style={{ color: "#64748b", fontSize: 13, lineHeight: 1.4 }}>{stage.helper}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {summaryChips.map((chip) => (
              <span
                key={chip.key}
                style={{
                  border: `1px solid ${chip.border}`,
                  background: chip.background,
                  color: chip.color,
                  borderRadius: 999,
                  padding: "4px 7px",
                  fontSize: 12,
                  fontWeight: 800,
                  lineHeight: 1.3,
                }}
              >
                {chip.label}
              </span>
            ))}
            {worksheetFilter !== "all" ? (
              <span
                style={{
                  border: "1px solid #ccfbf1",
                  background: "#f0fdfa",
                  color: "#0f766e",
                  borderRadius: 999,
                  padding: "4px 7px",
                  fontSize: 12,
                  fontWeight: 800,
                  lineHeight: 1.3,
                }}
              >
                {filteredSteps.length} shown
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div
        id={panelId}
        style={{
          display: "grid",
          gridTemplateColumns: "1fr",
          gap: 10,
          borderTop: "1px solid #E7EAF2",
          padding: 10,
        }}
      >
        {filteredSteps.length ? filteredSteps.map((step) => {
          const stepIndex = stage.steps.findIndex((candidate) => candidate.id === step.id);
          const detailPanelId = `pathway-step-${strand.key}-${stage.key}-${step.id}`;
          const manualPathwayStepId =
            getDetailedStepCanonicalPathwayStepId({
              subjectKey: selectedSubjectKey,
              strand,
              stage,
              step,
            }) || "";
          return (
          <DetailedMathematicsStepCard
            key={`${stage.key}-${step.id}`}
            strand={strand}
            stage={stage}
            stageIndex={stageIndex}
            currentStageIndex={currentStageIndex}
            step={step}
            stepIndex={stepIndex}
            unifiedPathwayStepStateIndex={unifiedPathwayStepStateIndex}
            assessmentAttempts={assessmentAttempts}
            selectedSubjectKey={selectedSubjectKey}
            selectedSubjectTitle={selectedSubjectTitle}
            familyId={familyId}
            selectedLearnerId={selectedLearnerId}
            returnPath={returnPath}
            capturePathBase={capturePathBase}
            isOpen={expandedStepId === detailPanelId}
            onToggle={() =>
            onExpandedStepChange(expandedStepId === detailPanelId ? null : detailPanelId)
            }
            densityMode={densityMode}
            manualCompletion={
              manualCompletions[
                buildManualPathwayCompletionKey(selectedLearnerId, manualPathwayStepId)
              ] || null
            }
            onDeckItems={onDeckItems}
            onDeckBusyStepId={onDeckBusyStepId}
            onManualCompletionChange={onManualCompletionChange}
            onPathwayProgressSaved={onPathwayProgressSaved}
            onPutStepOnDeck={onPutStepOnDeck}
            onRemoveStepFromDeck={onRemoveStepFromDeck}
          />
          );
        }) : (
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: 0,
              background: "#ffffff",
              padding: 10,
              color: "#64748b",
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            No steps match the current worksheet filter in this zone.
          </div>
        )}
      </div>
    </section>
  );
}

function DetailedMathematicsStepCard({
  strand,
  stage,
  stageIndex,
  currentStageIndex,
  step,
  stepIndex,
  unifiedPathwayStepStateIndex,
  assessmentAttempts,
  selectedSubjectKey,
  selectedSubjectTitle,
  familyId,
  selectedLearnerId,
  returnPath,
  capturePathBase,
  isOpen,
  onToggle,
  densityMode,
  manualCompletion,
  onDeckItems,
  onDeckBusyStepId,
  onManualCompletionChange,
  onPathwayProgressSaved,
  onPutStepOnDeck,
  onRemoveStepFromDeck,
}: {
  strand: MathematicsDetailedStrandWorkspace;
  stage: MathematicsDetailedStrandStage;
  stageIndex: number;
  currentStageIndex: number;
  step: MathematicsDetailedStrandStep;
  stepIndex: number;
  unifiedPathwayStepStateIndex: UnifiedPathwayStepStateIndex;
  assessmentAttempts: CleanAssessmentAttempt[];
  selectedSubjectKey: PathwaySubjectKey;
  selectedSubjectTitle: string;
  familyId: string;
  selectedLearnerId: string;
  returnPath: string;
  capturePathBase: string;
  isOpen: boolean;
  onToggle: () => void;
  densityMode: PathwayDensityMode;
  manualCompletion: ManualPathwayCompletionRecord | null;
  onDeckItems: LearningQueueItem[];
  onDeckBusyStepId: string;
  onManualCompletionChange: (pathwayStepId: string, completed: boolean) => void;
  onPathwayProgressSaved: () => void;
  onPutStepOnDeck: (registryItem: PathwayStepRegistryItem) => void;
  onRemoveStepFromDeck: (
    queueItemId: string,
    registryItem: PathwayStepRegistryItem | null,
  ) => void;
}) {
  const statusState = getWorkspaceDisplayedPathwayStatus(
    selectedSubjectKey,
    strand,
    stage,
    stageIndex,
    currentStageIndex,
    step,
    stepIndex,
    unifiedPathwayStepStateIndex,
  );
  const status = statusState.status;
  const statusPathwayStepId = statusState.pathwayStepId;
  const stageKey = stage.key;
  const strandKey = strand.key;
  const meta = statusMeta[status];
  const exactStepContext = supportsExactStepPathwayContext(selectedSubjectKey, strand.key);
  const displayStepNumber =
    strand.stages
      .slice(0, stageIndex)
      .reduce((total, candidateStage) => total + candidateStage.steps.length, 0) +
    stepIndex +
    1;
  const detailPanelId = `pathway-step-${strand.key}-${stage.key}-${step.id}`;
  const canonicalStepKey = useMemo(
    () => step.stepKey || buildPathwayRegistryStepKey(step.title, step.id),
    [step.id, step.stepKey, step.title],
  );
  const canonicalPathwayStepId =
    statusPathwayStepId ||
    resolveCanonicalPathwayStepIdFromParts({
      subjectKey: selectedSubjectKey,
      pathwayKey: strandKey,
      stageKey,
      stepKey: canonicalStepKey,
      stepNumber: String(step.id),
    });
  const registryStep = canonicalPathwayStepId
    ? getAllPathwaySteps().find((item) => item.id === canonicalPathwayStepId) || null
    : null;
  const planHref = buildPathwayCalendarHandoffHref({
    calendarPathname: returnPath.startsWith("/clean-my-pathways")
      ? "/clean-my-calendar"
      : "/my-calendar",
    learnerId: selectedLearnerId,
    registryItem: registryStep,
    returnTo: buildPathwayStepReturnHref({
      pathname: returnPath,
      subjectKey: selectedSubjectKey,
      strandKey,
      stageKey,
      pathwayStepId: registryStep?.id || canonicalPathwayStepId,
      stepKey: canonicalStepKey,
      learnerId: selectedLearnerId,
      detailPanelId,
    }),
  });
  const stepUnifiedState = getUnifiedPathwayStepState(
    unifiedPathwayStepStateIndex,
    registryStep?.id || canonicalPathwayStepId,
  );
  const progressStory = buildExplainableProgressStory({
    pathwayStepId: registryStep?.id || canonicalPathwayStepId || "",
    stepState: stepUnifiedState,
    attempts: assessmentAttempts,
  });
  const confidenceStatusLabel = stepUnifiedState?.assessmentConfidence || "Not assessed yet";
  const confidencePresentationStatus = toParentProgressStatus(
    confidenceStatusLabel,
    "assessment-status",
  );
  const latestEvidenceEntry = stepUnifiedState?.latestEvidenceEntry ?? null;
  const evidenceProgressMeta =
    progressStory.currentProgressSource !== "parent-confirmation" &&
    stepUnifiedState?.latestStatusSource === "evidence"
      ? getWorksheetEvidenceProgressMeta(latestEvidenceEntry)
      : null;
  const displayedProgressStatus =
    progressStory.currentProgressSource === "parent-confirmation"
      ? progressStory.currentProgress
      : evidenceProgressMeta?.label ||
        (exactStepContext
          ? confidencePresentationStatus
          : getCustomerPathwayStatusLabel(status));
  const statusChipMeta = parentProgressChipMeta[
    displayedProgressStatus || "Not checked yet"
  ];
  const worksheetResource = getWorksheetResourceForPathwayStep({
    pathwayStepId: canonicalPathwayStepId,
    stepKey: canonicalStepKey,
    subjectKey: selectedSubjectKey,
    strandKey,
    stageKey,
  });
  const onDeckItem = onDeckItems.find(
    (item) =>
      item.learnerId === selectedLearnerId &&
      item.pathwayStepId === canonicalPathwayStepId,
  ) || null;
  const stepOnDeck = hasLearningQueueItemForStep(
    onDeckItems,
    selectedLearnerId,
    canonicalPathwayStepId || "",
  );
  const onDeckActionUnavailable = !registryStep || !selectedLearnerId || !familyId;
  const visibleThumbnail = getVisiblePathwayThumbnail(worksheetResource, {
    isStaffPreview: false,
  });
  const displayedStageTitle = worksheetResource?.stageDisplay || stage.title;
  const captureReturnTo = buildPathwayStepReturnHref({
    pathname: returnPath,
    subjectKey: selectedSubjectKey,
    strandKey,
    stageKey,
    pathwayStepId: canonicalPathwayStepId,
    stepKey: canonicalStepKey,
    learnerId: selectedLearnerId,
    detailPanelId,
  });
  const exactStepAssessment = exactStepContext
    ? getStepAssessmentForPathwayStep({
        pathwayStepId: canonicalPathwayStepId,
        stepKey: canonicalStepKey,
        strandKey,
      })
    : null;
  const exactStepPractice = exactStepContext
    ? getStepPracticeForPathwayStep({
        pathwayStepId: canonicalPathwayStepId,
        stepKey: canonicalStepKey,
        strandKey,
      })
    : null;
  const assessmentHref = exactStepAssessment
    ? `/assessments/number?${new URLSearchParams({
        source: "my-pathways",
        stepAssessmentKey: exactStepAssessment.key,
        subjectKey: exactStepAssessment.subjectKey,
        strandKey: exactStepAssessment.strandKey,
        stageKey: exactStepAssessment.stageKey,
        pathwayStepId: exactStepAssessment.pathwayStepId,
        stepKey: exactStepAssessment.stepKey,
        progressionBandKey: exactStepAssessment.progressionBandKey,
        itemBankKey: exactStepAssessment.parentItemBankKey,
        learnerId: selectedLearnerId,
        returnTo: captureReturnTo,
      }).toString()}`
    : "";
  const practiceHref = exactStepPractice
    ? `/practice/number-targeted?${new URLSearchParams({
        source: "my-pathways",
        stepPracticeKey: exactStepPractice.key,
        subjectKey: exactStepPractice.subjectKey,
        strandKey: exactStepPractice.strandKey,
        stageKey: exactStepPractice.stageKey,
        pathwayStepId: exactStepPractice.pathwayStepId,
        stepKey: exactStepPractice.stepKey,
        learnerId: selectedLearnerId,
        returnTo: captureReturnTo,
      }).toString()}`
    : "";
  const captureParams = buildPathwayCaptureSearchParams(
    {
      source: "my-pathways",
      subjectKey: selectedSubjectKey,
      subjectLabel: selectedSubjectTitle,
      pathwayKey: strandKey,
      pathwayLabel: strand.pathwayLabel,
      stageKey,
      stageLabel: displayedStageTitle,
      pathwayStepId: canonicalPathwayStepId,
      stepKey: canonicalStepKey,
      stepNumber: String(step.id),
      stepTitle: step.title,
      stepMeaning: step.meaning,
      skillFocus: step.skillFocus,
    },
    {
      learnerId: selectedLearnerId || null,
      learningAreaKey: selectedSubjectKey,
      learningAreaLabel: selectedSubjectTitle,
    },
  );
  const captureBaseHref = appendPathwayCaptureReturnTo(
    `${capturePathBase}?${captureParams.toString()}`,
    captureReturnTo,
  );
  const captureHref = worksheetResource
    ? appendWorksheetEvidenceCaptureParams(captureBaseHref, worksheetResource, captureReturnTo)
    : captureBaseHref;
  const pathwayResourceName =
    pathwayResourceLabel(worksheetResource?.resourceType) || "Resource";
  const worksheetStatus = worksheetResource
    ? `${pathwayResourceName} ready`
    : "No resource";
  const worksheetFileName = worksheetResource?.fileName || "";
  const isStepSecure =
    isUnifiedPathwayStepComplete(stepUnifiedState) ||
    evidenceProgressMeta?.label === "Secure" ||
    status === "Secure";
  const manualComplete = Boolean(manualCompletion?.completed);
  const stepComplete = manualComplete || isStepSecure;
  const isCurrentLearningStep = stageIndex === currentStageIndex && stepIndex === 0;
  const showStepActions = isOpen || isCurrentLearningStep;
  const nextDetailedStep = (() => {
    const currentStageStep = stage.steps[stepIndex + 1] || null;
    if (currentStageStep) {
      return { stage, step: currentStageStep };
    }

    const nextStage = strand.stages[stageIndex + 1] || null;
    const nextStageStep = nextStage?.steps[0] || null;
    return nextStage && nextStageStep ? { stage: nextStage, step: nextStageStep } : null;
  })();
  const nextDetailedStepHref = nextDetailedStep
    ? buildPathwayStepReturnHref({
        pathname: returnPath,
        subjectKey: selectedSubjectKey,
        strandKey,
        stageKey: nextDetailedStep.stage.key,
        pathwayStepId: resolveCanonicalPathwayStepIdFromParts({
          subjectKey: selectedSubjectKey,
          pathwayKey: strandKey,
          stageKey: nextDetailedStep.stage.key,
          stepKey: buildPathwayRegistryStepKey(
            nextDetailedStep.step.title,
            nextDetailedStep.step.id,
          ),
          stepNumber: String(nextDetailedStep.step.id),
        }),
        stepKey: buildPathwayRegistryStepKey(
          nextDetailedStep.step.title,
          nextDetailedStep.step.id,
        ),
        learnerId: selectedLearnerId,
        detailPanelId: `pathway-step-${strand.key}-${nextDetailedStep.stage.key}-${nextDetailedStep.step.id}`,
      })
    : "";
  const pathwayAnalyticsContext = {
    subjectKey: selectedSubjectKey,
    strandKey,
    stageKey,
    pathwayStepId: canonicalPathwayStepId || "",
    stepKey: canonicalStepKey,
    progressStatus: displayedProgressStatus || "Not checked yet",
    isCurrentLearningStep,
    hasPractice: Boolean(exactStepPractice),
    hasAssessment: Boolean(exactStepAssessment),
    hasWorksheet: Boolean(worksheetResource),
    hasNextStep: Boolean(isStepSecure && nextDetailedStepHref),
  } as const;
  const readbackEventKeyRef = useRef("");
  useEffect(() => {
    const latestCheck = progressStory.latestCheck;
    if (
      !isOpen ||
      getReturnedPathwayDetailPanelId() !== detailPanelId ||
      !latestCheck
    ) {
      return;
    }
    const readbackKey = `${detailPanelId}:${latestCheck.id}`;
    if (readbackEventKeyRef.current === readbackKey) return;
    trackPathwayAnalyticsEvent("pathway_assessment_readback_shown", {
      subjectKey: selectedSubjectKey,
      strandKey,
      stageKey,
      pathwayStepId: canonicalPathwayStepId || "",
      stepKey: canonicalStepKey,
      isCurrentLearningStep,
      hasPractice: Boolean(exactStepPractice),
      hasAssessment: Boolean(exactStepAssessment),
      hasWorksheet: Boolean(worksheetResource),
      hasNextStep: Boolean(isStepSecure && nextDetailedStepHref),
      progressStatus: latestCheck.factualStatus,
    });
    readbackEventKeyRef.current = readbackKey;
  }, [
    canonicalPathwayStepId,
    canonicalStepKey,
    currentStageIndex,
    detailPanelId,
    exactStepAssessment,
    exactStepPractice,
    isCurrentLearningStep,
    isOpen,
    isStepSecure,
    nextDetailedStepHref,
    progressStory.latestCheck,
    selectedSubjectKey,
    stageIndex,
    stageKey,
    stepIndex,
    strandKey,
    worksheetResource,
  ]);

  return (
    <article
      className="mylearna-pathway-step-card"
      data-guidance-id="pathways-step-card"
      style={{
        border: stepComplete
          ? "1px solid #dbe3ef"
          : evidenceProgressMeta
          ? `1px solid ${evidenceProgressMeta.border}`
          : "1px solid #E7EAF2",
        borderRadius: 14,
        background: stepComplete
          ? "#F8FAFC"
          : evidenceProgressMeta
            ? evidenceProgressMeta.fill
            : "#ffffff",
        padding: densityMode === "compact" ? "11px 12px" : "14px 15px",
        display: "grid",
        gap: densityMode === "compact" ? 9 : 11,
        opacity: stepComplete ? 0.78 : 1,
        boxShadow: stepComplete
          ? "none"
          : evidenceProgressMeta
          ? "0 8px 22px rgba(23,32,75,0.06)"
          : "0 3px 10px rgba(23,32,75,0.025)",
      }}
    >
      <div
        className="mylearna-pathway-step-card-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div className="mylearna-pathway-step-title-block" style={{ display: "grid", gap: 4, maxWidth: 760, minWidth: 0 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <span
              style={{
                border: "1px solid #dbeafe",
                background: "#eff6ff",
                color: "#1d4ed8",
                borderRadius: 999,
                padding: "2px 7px",
                fontSize: 11,
                fontWeight: 650,
              }}
            >
              Step {displayStepNumber}
            </span>
            <strong style={{ color: "#17204B", fontSize: 13, lineHeight: 1.25, fontWeight: 600 }}>
              {step.title}
            </strong>
          </div>
          {isOpen ? (
            <div style={{ color: "#475569", fontSize: 13, lineHeight: 1.45 }}>{step.meaning}</div>
          ) : null}
        </div>

        <div className="mylearna-pathway-step-status-row" style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center" }}>
          {isStepSecure ? (
            <span
              style={{
                border: "1px solid #bbf7d0",
                borderRadius: 999,
                background: "#f0fdf4",
                color: "#166534",
                padding: "5px 8px",
                minHeight: 34,
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                fontSize: 12,
                fontWeight: 750,
                lineHeight: 1.2,
              }}
            >
              Complete
            </span>
          ) : (
            <label
              onClick={(event) => event.stopPropagation()}
              style={{
                border: manualComplete ? "1px solid #bbf7d0" : "1px solid #dbeafe",
                borderRadius: 999,
                background: manualComplete ? "#f0fdf4" : "#ffffff",
                color: manualComplete ? "#166534" : "#1d4ed8",
                padding: "5px 8px",
                minHeight: 34,
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                cursor: "pointer",
                fontSize: 12,
                fontWeight: 750,
                lineHeight: 1.2,
              }}
            >
              <input
                type="checkbox"
                checked={manualComplete}
                onChange={(event) =>
                  onManualCompletionChange(canonicalPathwayStepId || "", event.target.checked)
                }
                aria-label={`${manualComplete ? "Complete" : "Mark complete"}: ${step.title}`}
                style={{ width: 16, height: 16, margin: 0, accentColor: "#2F9D68" }}
              />
              <span>{manualComplete ? "Complete" : "Mark complete"}</span>
            </label>
          )}
            <div
              data-guidance-id="pathways-progress-status"
              title={
                progressStory.currentProgressSource === "parent-confirmation"
                  ? "Confirmed by you."
                  : evidenceProgressMeta?.helper ||
                (exactStepContext ? confidenceStatusLabel : meta.helper)
              }
              style={{
                border: `1px solid ${statusChipMeta.border}`,
                borderRadius: 999,
                background: statusChipMeta.fill,
                padding: "4px 7px",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  background: statusChipMeta.dot,
                  flexShrink: 0,
                }}
              />
              <strong style={{ color: statusChipMeta.text, fontSize: 12, fontWeight: 650 }}>
                {progressStory.currentProgressSource === "parent-confirmation"
                  ? progressStory.currentProgress
                  : evidenceProgressMeta
                  ? evidenceProgressMeta.label
                  : displayedProgressStatus || "Not checked yet"}
              </strong>
            </div>

            <div
              style={{
                border: `1px solid ${worksheetResource ? "#bbf7d0" : "#e2e8f0"}`,
                borderRadius: 999,
                background: worksheetResource ? "#f0fdf4" : "#f8fafc",
                color: worksheetResource ? "#166534" : "#64748b",
                padding: "4px 7px",
                fontSize: 12,
                fontWeight: 650,
                lineHeight: 1.3,
              }}
              title={worksheetFileName || "No resource is available for this step yet."}
            >
              {worksheetStatus}
            </div>

          <button
            type="button"
            onClick={() => {
              if (!isOpen) {
                trackPathwayAnalyticsEvent("pathway_step_opened", pathwayAnalyticsContext);
              }
              onToggle();
            }}
            aria-expanded={isOpen}
            aria-controls={detailPanelId}
            style={{
              border: "1px solid #dbeafe",
              background: "#ffffff",
              color: "#1d4ed8",
              borderRadius: 999,
              padding: "4px 7px",
              fontSize: 12,
              fontWeight: 650,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span>{isOpen ? "Hide support" : "More support"}</span>
            <span
              aria-hidden="true"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 18,
                height: 18,
                borderRadius: 999,
                border: "1px solid #dbeafe",
                background: "#eff6ff",
                transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 140ms ease",
                fontSize: 11,
              }}
            >
              v
            </span>
          </button>
        </div>
      </div>

      {visibleThumbnail ? (
        <figure
          style={{
            margin: 0,
            border: "1px solid #E7EAF2",
            borderRadius: 14,
            overflow: "hidden",
            background: "#F8FAFC",
            display: "grid",
            gap: 0,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={visibleThumbnail.src}
            alt={visibleThumbnail.alt}
            style={{ width: "100%", maxHeight: 160, objectFit: "cover", display: "block" }}
          />
          {visibleThumbnail.staffOnly ? (
            <figcaption
              style={{
                padding: "6px 9px",
                color: "#92400e",
                background: "#fffbeb",
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              {visibleThumbnail.label || "Hidden from customers"}
            </figcaption>
          ) : null}
        </figure>
      ) : null}

      {showStepActions ? (
        <CleanPathwayStepActionRow
          captureHref={captureHref}
          practiceHref={practiceHref}
          assessmentHref={assessmentHref}
          planHref={planHref}
          nextStepHref={isStepSecure ? nextDetailedStepHref : ""}
          autoCheckStatus={progressStory.latestCheck?.factualStatus || null}
          parentProgress={progressStory.currentProgress}
          emphasizePrimary={isCurrentLearningStep}
          familyId={familyId}
          learnerId={selectedLearnerId}
          subjectKey={selectedSubjectKey}
          subjectTitle={selectedSubjectTitle}
          strandKey={strand.key}
          strandTitle={strand.title}
          stageKey={stage.key}
          stageTitle={displayedStageTitle}
          pathwayStepId={canonicalPathwayStepId || ""}
          stepKey={canonicalStepKey}
          stepTitle={step.title}
          confidenceStatusLabel={confidenceStatusLabel}
          isExactStepContext={exactStepContext}
          worksheetResource={worksheetResource}
          latestEvidenceEntry={stepUnifiedState?.latestEvidenceEntry ?? null}
          manualComplete={stepComplete}
          onDeck={stepOnDeck}
          onDeckBusy={onDeckBusyStepId === (registryStep?.id || canonicalPathwayStepId)}
          onDeckUnavailable={onDeckActionUnavailable}
          onManualCompletionChange={
            canonicalPathwayStepId
              ? (completed) => onManualCompletionChange(canonicalPathwayStepId, completed)
              : undefined
          }
          onPutOnDeck={
            registryStep && !stepOnDeck
              ? () => onPutStepOnDeck(registryStep)
              : undefined
          }
          onRemoveFromDeck={
            onDeckItem
              ? () => onRemoveStepFromDeck(onDeckItem.id, registryStep)
              : undefined
          }
        />
      ) : null}

      {isOpen && registryStep ? (
        <CleanPathwayProgressConfirmation
          familyId={familyId}
          learnerId={selectedLearnerId}
          subjectKey={registryStep.subjectKey}
          stageKey={registryStep.stageKey as CleanAssessmentStageKey}
          strandKey={registryStep.strandKey}
          stepKey={registryStep.stepKey}
          pathwayStepId={registryStep.id}
          confirmedStatus={stepUnifiedState?.assessmentStatusRecord?.status || null}
          evidenceSuggestion={
            stepUnifiedState?.assessmentStatusRecord
              ? null
              : getWorksheetEvidenceProgressLabel(latestEvidenceEntry)
          }
          onSaved={onPathwayProgressSaved}
        />
      ) : null}

      {isOpen ? <ExplainableProgressStorySection story={progressStory} /> : null}

      <div
        id={detailPanelId}
        hidden={!isOpen}
        style={
          isOpen
            ? {
                border: "1px solid #E7EAF2",
                borderRadius: 16,
                background: "#ffffff",
                padding: 12,
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 10,
              }
            : { display: "none" }
        }
      >
        <div className="mylearna-pathway-guidance-desktop" style={{ display: "contents" }}>
          <PathwayStepGuidanceSection title="What this means" content={step.meaning} />
          <PathwayStepGuidanceSection title="Skill focus" content={step.skillFocus} />
          <PathwayStepGuidanceSection title="Learning goal" content={step.learningIntention} />
          <PathwayStepGuidanceListSection title="Success looks like" items={step.successCriteria} />
          <PathwayStepGuidanceSection title="Support activity" content={step.practiceActivity} />
          <PathwayStepGuidanceListSection title="Evidence idea" items={step.evidenceExamples.slice(0, 2)} />
          <PathwayStepGuidanceSection
            title="Check later"
            content={step.assessmentCheck}
          />
        </div>
        <details className="mylearna-pathway-guidance-mobile">
          <summary>More learning support</summary>
          <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
            <PathwayStepGuidanceSection title="What this means" content={step.meaning} />
            <PathwayStepGuidanceSection title="Learning goal" content={step.learningIntention} />
            <PathwayStepGuidanceListSection title="Success looks like" items={step.successCriteria} />
            <PathwayStepGuidanceSection title="Support activity" content={step.practiceActivity} />
            <PathwayStepGuidanceListSection title="Evidence idea" items={step.evidenceExamples.slice(0, 2)} />
          </div>
        </details>
      </div>
    </article>
  );
}

function getReturnedPathwayDetailPanelId() {
  if (typeof window === "undefined") return "";
  const panelId = window.location.hash.replace(/^#/, "");
  return panelId.startsWith("pathway-step-") ? panelId : "";
}

function formatProgressStoryDate(value: string | null) {
  if (!value) return null;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
  }).format(parsed);
}

function nextActionCopy(action: ExplainableProgressNextAction) {
  switch (action) {
    case "confirm-progress":
      return "Confirm progress";
    case "more-support":
      return "Use the support activity";
    case "check-understanding":
      return CUSTOMER_PATHWAY_ASSESSMENT_AVAILABLE ? "Check understanding" : null;
    case "next-step":
      return "Continue to the next step";
    case "review-this-step":
      return "Review this step and update progress";
    case "add-completed-work":
    default:
      return "Add to Portfolio";
  }
}

function ExplainableProgressStorySection({
  story,
}: {
  story: ReturnType<typeof buildExplainableProgressStory>;
}) {
  const confirmedDate = formatProgressStoryDate(story.currentProgressConfirmedAt);
  const observedDate = formatProgressStoryDate(story.latestObservedAt);
  const evidenceDate = formatProgressStoryDate(story.latestEvidence?.observedOn || null);
  const checkDate = formatProgressStoryDate(story.latestCheck?.completedAt || null);
  const checkSummary = story.latestCheck
    ? story.latestCheck.itemCount > 0
      ? `${story.latestCheck.factualStatus} · ${story.latestCheck.correctCount} of ${story.latestCheck.itemCount} correct`
      : story.latestCheck.factualStatus
    : null;
  const visibleNextActionCopy = nextActionCopy(story.nextAction);

  return (
    <section
      aria-label="Explainable progress"
      style={{
        border: "1px solid #DDD6FE",
        borderRadius: 16,
        background: "#FAF9FF",
        padding: 14,
        display: "grid",
        gap: 12,
      }}
    >
      <div style={{ display: "grid", gap: 4 }}>
        <div style={eyebrowStyle}>Current progress</div>
        <strong style={{ color: "#17204B", fontSize: 18 }}>{story.currentProgress}</strong>
        {story.currentProgressSource === "parent-confirmation" ? (
          <span style={{ color: "#5B6478", fontSize: 13 }}>
            Confirmed by you{confirmedDate ? ` · ${confirmedDate}` : ""}
          </span>
        ) : (
          <span style={{ color: "#5B6478", fontSize: 13 }}>
            No progress confirmation has been saved yet.
          </span>
        )}
      </div>

      <div style={{ display: "grid", gap: 7 }}>
        <div style={eyebrowStyle}>Why this is shown</div>
        {story.supportingEvidenceCount ? (
          <div style={{ color: "#334155", fontSize: 13 }}>
            {story.supportingEvidenceCount} supporting learning {story.supportingEvidenceCount === 1 ? "record" : "records"}
            {story.latestEvidence
              ? ` · Latest: ${story.latestEvidence.title}${evidenceDate ? ` · ${evidenceDate}` : ""}`
              : ""}
          </div>
        ) : null}
        {story.latestObservedProgress ? (
          <div style={{ color: "#334155", fontSize: 13 }}>
            Latest observed progress: <strong>{story.latestObservedProgress}</strong>
            {observedDate ? ` · ${observedDate}` : ""}
          </div>
        ) : null}
        {story.completedCheckCount ? (
          <div style={{ color: "#334155", fontSize: 13 }}>
            {story.completedCheckCount} completed {story.completedCheckCount === 1 ? "check" : "checks"}
            {checkSummary ? ` · Latest check: ${checkSummary}` : ""}
            {checkDate ? ` · ${checkDate}` : ""}
          </div>
        ) : null}
        {!story.supportingEvidenceCount && !story.latestObservedProgress && !story.completedCheckCount ? (
          <div style={{ color: "#5B6478", fontSize: 13 }}>
            No supporting learning records or completed checks have been saved yet.
          </div>
        ) : null}
      </div>

      {story.hasSignalConflict && story.conflictExplanation ? (
        <p
          style={{
            margin: 0,
            borderLeft: "3px solid #F59E0B",
            paddingLeft: 10,
            color: "#854D0E",
            fontSize: 13,
            lineHeight: 1.5,
          }}
        >
          {story.conflictExplanation}
        </p>
      ) : null}

      {visibleNextActionCopy ? (
        <div style={{ display: "grid", gap: 3 }}>
          <div style={eyebrowStyle}>Next</div>
          <strong style={{ color: "#17204B", fontSize: 14 }}>{visibleNextActionCopy}</strong>
        </div>
      ) : null}
    </section>
  );
}

function PathwayComingLaterStrandSection({
  domain,
}: {
  domain: SubjectStrandCard;
}) {
  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 14,
          alignItems: "flex-start",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "grid", gap: 8, maxWidth: 820 }}>
          <div style={eyebrowStyle}>Selected strand</div>
          <h2 style={{ margin: 0, color: "#0f172a", fontSize: 24 }}>{domain.title}</h2>
          <p style={{ margin: 0, color: "#475569", lineHeight: 1.7 }}>{domain.description}</p>
        </div>

        <div style={{ display: "grid", gap: 8, flex: "1 1 240px", minWidth: 0 }}>
          <div style={eyebrowStyle}>Why it matters</div>
          <div style={{ color: "#475569", lineHeight: 1.6 }}>{domain.whyItMatters}</div>
        </div>
      </div>

      <section style={helperCardStyle}>
        <strong style={{ color: "#0f172a" }}>This strand workspace is being developed.</strong>
        <p style={{ margin: 0, color: "#475569", lineHeight: 1.7 }}>
          The strand stays visible in the map so families can see what is coming next in
          this subject without the page turning into a long curriculum archive.
        </p>
      </section>
    </div>
  );
}

function PathwayStepGuidanceSection({
  title,
  content,
}: {
  title: string;
  content: string;
}) {
  return (
    <section
      style={{
        border: "1px solid #E7EAF2",
        borderRadius: 14,
        background: "#F8FAFC",
        padding: 10,
        display: "grid",
        gap: 5,
      }}
    >
      <div style={{ ...eyebrowStyle, color: "#6C4DF6", fontSize: 10 }}>{title}</div>
      <div style={{ color: "#5B6478", lineHeight: 1.45, fontSize: 13 }}>{content}</div>
    </section>
  );
}

function PathwayStepGuidanceListSection({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  return (
    <section
      style={{
        border: "1px solid #E7EAF2",
        borderRadius: 14,
        background: "#F8FAFC",
        padding: 10,
        display: "grid",
        gap: 6,
      }}
    >
      <div style={{ ...eyebrowStyle, color: "#6C4DF6", fontSize: 10 }}>{title}</div>
      <ul
        style={{
          margin: 0,
          paddingLeft: 16,
          color: "#5B6478",
          fontSize: 13,
          lineHeight: 1.45,
          display: "grid",
          gap: 4,
        }}
      >
        {items.map((item) => (
          <li key={`${title}-${item}`}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export default function CleanPathwaysWorkspace() {
  return <PathwaysWorkspaceBody />;
}
