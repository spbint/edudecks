import {privateLearningPath} from "../privateLearningPath";
type ProductAnalyticsProperties = Record<string, unknown>;

export type ProductViewportCategory = "phone" | "tablet" | "laptop" | "desktop" | "unknown";
export type ProductDisplayMode = "browser" | "standalone" | "unknown";

export const PRODUCT_ANALYTICS_DISTINCT_ID_KEY = "mylearna.productAnalytics.distinctId";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ?? "";
const POSTHOG_HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() ?? "").replace(/\/+$/, "");

const SAFE_PROPERTY_KEYS = new Set([
  "mission",
  "step",
  "presentation",
  "area",
  "surface",
  "route",
  "featureArea",
  "learnerCount",
  "subject",
  "strand",
  "stepNumber",
  "questionCount",
  "correctCount",
  "incorrectCount",
  "notSureCount",
  "supportRecommendedCount",
  "scoreBand",
  "parentJudgementPresent",
  "hasEvidence",
  "hasOnDeck",
  "reportPeriodDays",
  "blockType",
  "hasLearner",
  "hasLearningArea",
  "hasStartTime",
  "hasEndTime",
  "viewType",
  "source",
  "from_priority",
  "to_priority",
  "position",
  "queueSize",
  "entryType",
  "dateRangeDays",
  "format",
  "hasImage",
  "hasCaption",
  "includeLearnerName",
  "includeLearningArea",
  "includeHashtag",
  "recommendationId",
  "recommendationCategory",
  "supportMode",
  "hasMultipleLearners",
  "completionSource",
  "stateChanged",
  "viewportCategory",
  "failureStage",
  "onlineHint",
  "returnKind",
  "includeInPortfolio",
  "includeInReport",
  "hasAttachment",
  "outcome",
  "destination",
  "metric",
  "metricValue",
  "metricRating",
  "timestamp",
  "attemptId",
  "journey",
  "challengeType",
  "resultReason",
  "durationMs",
  "imagePreparationMs",
  "pdfAssemblyMs",
  "evidenceCount",
  "imageCount",
  "preparedImageCount",
  "failedImageCount",
  "webpConversionCount",
  "public_source",
  "page_path",
  "resource_id",
  "resource_asset",
  "sizeBucket",
  "subjectKey",
  "strandKey",
  "stageKey",
  "stepKey",
  "pathwayStepId",
  "progressStatus",
  "recommendedAction",
  "isCurrentLearningStep",
  "hasPractice",
  "hasAssessment",
  "hasWorksheet",
  "hasNextStep",
  "assessmentDepth",
  "itemCount",
  "taskCount",
  "sourceSurface",
  "captureMode",
  "isEdit",
  "hadMeaningfulInput",
  "attachmentCategory",
  "isJustCaptured",
  "reportEntrySource",
  "displayMode",
  "attachmentSource",
  "permissionState",
  "installOutcome",
  "uploadDurationMs",
]);

const UNSAFE_KEY_PATTERN =
  /(name|email|text|body|note|description|answer|response|file|photo|content|title|message)/i;

function isBrowser() {
  return typeof window !== "undefined";
}

// The AU family candidate uses essential operational diagnostics only.
export function optionalFamilyAnalytics(): boolean { return false; }

function isConfigured() {
  return optionalFamilyAnalytics() && Boolean(POSTHOG_KEY && POSTHOG_HOST);
}

export function getProductViewportCategory(
  width = typeof window === "undefined" ? null : window.innerWidth,
): ProductViewportCategory {
  if (typeof width !== "number" || !Number.isFinite(width) || width <= 0) return "unknown";
  if (width < 768) return "phone";
  if (width < 1024) return "tablet";
  if (width < 1440) return "laptop";
  return "desktop";
}

export function getProductDisplayMode(
  matchMedia: ((query: string) => { matches: boolean }) | null =
    isBrowser() && typeof window.matchMedia === "function" ? window.matchMedia.bind(window) : null,
): ProductDisplayMode {
  if (!matchMedia) return "unknown";
  if (matchMedia("(display-mode: standalone)").matches) return "standalone";
  return "browser";
}

export function sanitizeProductAnalyticsProperties(
  properties: ProductAnalyticsProperties = {},
) {
  const sanitized: ProductAnalyticsProperties = {};

  for (const [key, value] of Object.entries(properties)) {
    if (!SAFE_PROPERTY_KEYS.has(key) || UNSAFE_KEY_PATTERN.test(key)) {
      continue;
    }

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean" ||
      value === null
    ) {
      sanitized[key] = value;
    }
  }

  sanitized.timestamp = new Date().toISOString();
  return sanitized;
}

function getAnonymousDistinctId() {
  if (!isBrowser()) return "anonymous";

  const existing = window.localStorage.getItem(PRODUCT_ANALYTICS_DISTINCT_ID_KEY);
  if (existing) return existing;

  const generated =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `anon-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  window.localStorage.setItem(PRODUCT_ANALYTICS_DISTINCT_ID_KEY, generated);
  return generated;
}

function posthogCapture(
  eventName: string,
  properties: ProductAnalyticsProperties,
  userId?: string | null,
  trustedProperties: ProductAnalyticsProperties = {},
) {
  if (!isBrowser() || privateLearningPath(window.location.pathname) || !isConfigured()) return;

  const payload = JSON.stringify({
    api_key: POSTHOG_KEY,
    event: eventName,
    distinct_id: userId || getAnonymousDistinctId(),
    properties: {
      ...sanitizeProductAnalyticsProperties(properties),
      ...trustedProperties,
    },
  });

  const url = `${POSTHOG_HOST}/capture/`;

  if (navigator.sendBeacon) {
    const blob = new Blob([payload], { type: "application/json" });
    navigator.sendBeacon(url, blob);
    return;
  }

  void fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  }).catch(() => {
    // Analytics must never interrupt product use.
  });
}

export function trackProductEvent(
  eventName: string,
  properties: ProductAnalyticsProperties = {},
  userId?: string | null,
) {
  posthogCapture(eventName, properties, userId);
}

export function trackCoreJourneyEvent(
  eventName: string,
  properties: ProductAnalyticsProperties = {},
  userId?: string | null,
) {
  trackProductEvent(
    eventName,
    {
      ...properties,
      viewportCategory: getProductViewportCategory(),
      displayMode: getProductDisplayMode(),
    },
    userId,
  );
}

export function resetProductAnalyticsIdentity() {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(PRODUCT_ANALYTICS_DISTINCT_ID_KEY);
  } catch {
    // Analytics identity cleanup must never block sign-out.
  }
}

export function identifyProductUser(userId: string | null | undefined, safeProperties: ProductAnalyticsProperties = {}) {
  if (!optionalFamilyAnalytics() || !userId || !isBrowser() || privateLearningPath(window.location.pathname)) return;
  posthogCapture(
    "$identify",
    safeProperties,
    userId,
    { $anon_distinct_id: getAnonymousDistinctId() },
  );
}

export function trackPageView(route: string, area: string, userId?: string | null) {
  trackCoreJourneyEvent("app_page_viewed", { route, area }, userId);
}

export function getScoreBand(correctCount: number, questionCount: number) {
  if (questionCount <= 0) return "unknown";
  const ratio = correctCount / questionCount;
  if (ratio >= 0.85) return "high";
  if (ratio >= 0.5) return "medium";
  return "low";
}
