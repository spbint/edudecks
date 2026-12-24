import { describe, expect, it } from "vitest";
import {
  LEARNER_ABUSE_CEILING_LIMIT,
  LEARNER_ABUSE_CEILING_MESSAGE,
  FREE_FAMILY_PORTFOLIO_STORAGE_BYTES,
  FREE_PORTFOLIO_STORAGE_FULL_MESSAGE,
  FREE_PORTFOLIO_STORAGE_NEAR_LIMIT_MESSAGE,
  MEDIA_UPLOADS_PAUSED_MESSAGE,
  NEW_FAMILY_ACTIVATION_PAUSED_MESSAGE,
  PLATFORM_RATE_LIMIT_MESSAGE,
  getLearnerAbuseCeilingState,
  getFreePortfolioStoragePresentation,
  normalizePlatformGuardrailMessage,
  wouldExceedFreePortfolioStorageAllowance,
  type FreePortfolioStorageUsage,
} from "@/lib/clean/entitlements/freeGuardrails";

function usage(overrides: Partial<FreePortfolioStorageUsage>): FreePortfolioStorageUsage {
  return {
    familyId: "family-1",
    academicYearId: "year-2026",
    allowanceBytes: FREE_FAMILY_PORTFOLIO_STORAGE_BYTES,
    usedBytes: 0,
    reservedBytes: 0,
    remainingBytes: FREE_FAMILY_PORTFOLIO_STORAGE_BYTES,
    ...overrides,
  };
}

describe("MyLearna Free V1 guardrails", () => {
  it("distinguishes unavailable uploads from used-up storage", () => {
    const result = getFreePortfolioStoragePresentation(usage({ allowanceBytes: 0, remainingBytes: 0 }));
    expect(result.level).toBe("full");
    expect(result.message).toContain("uploads are unavailable");
    expect(result.message).not.toContain("storage is full");
  });

  it.each([
    [0, true],
    [1, true],
    [2, true],
    [19, true],
    [20, false],
  ])("allows adding a learner when the family has %i learners", (learnerCount, expected) => {
    expect(getLearnerAbuseCeilingState(learnerCount).canAddLearner).toBe(expected);
  });

  it("blocks an additional learner when the family already has 20 learners", () => {
    expect(getLearnerAbuseCeilingState(20)).toEqual({
      learnerCount: 20,
      limit: LEARNER_ABUSE_CEILING_LIMIT,
      canAddLearner: false,
      message: LEARNER_ABUSE_CEILING_MESSAGE,
    });
  });

  it("does not include a legacy 3-learner free-facing message", () => {
    expect(LEARNER_ABUSE_CEILING_MESSAGE).not.toContain("MyLearna Free supports up to 3 learners per family.");
  });

  it("keeps the Free family media allowance fixed at 5 MB", () => {
    expect(FREE_FAMILY_PORTFOLIO_STORAGE_BYTES).toBe(5242880);
  });

  it("guides families without a matching learning year while keeping uploads blocked", () => {
    const result = getFreePortfolioStoragePresentation(
      usage({ academicYearId: null, allowanceBytes: 0, remainingBytes: 0 }),
    );
    expect(result.level).toBe("full");
    expect(result.message).toContain("My Calendar");
    expect(result.message).not.toContain("storage is full");
  });

  it("stays quiet below 70 percent storage usage", () => {
    expect(
      getFreePortfolioStoragePresentation(
        usage({
          usedBytes: 3 * 1024 * 1024,
          remainingBytes: 2 * 1024 * 1024,
        }),
      ),
    ).toEqual({ level: "none", message: null });
  });

  it("shows restrained usage at 70 percent storage usage", () => {
    expect(
      getFreePortfolioStoragePresentation(
        usage({
          usedBytes: 4 * 1024 * 1024,
          remainingBytes: 1 * 1024 * 1024,
        }),
      ),
    ).toEqual({
      level: "usage",
      message: "Portfolio storage: 4 MB of 5 MB used this learning year.",
    });
  });

  it("shows the near-limit message at 90 percent storage usage", () => {
    expect(
      getFreePortfolioStoragePresentation(
        usage({
          usedBytes: 4.5 * 1024 * 1024,
          remainingBytes: 0.5 * 1024 * 1024,
        }),
      ),
    ).toEqual({
      level: "near-limit",
      message: FREE_PORTFOLIO_STORAGE_NEAR_LIMIT_MESSAGE,
    });
  });

  it("shows the full message at or above the allowance", () => {
    expect(
      getFreePortfolioStoragePresentation(
        usage({
          usedBytes: 5 * 1024 * 1024,
          remainingBytes: 0,
        }),
      ),
    ).toEqual({
      level: "full",
      message: FREE_PORTFOLIO_STORAGE_FULL_MESSAGE,
    });
  });

  it("allows uploads under and exactly to the remaining allowance", () => {
    const currentUsage = usage({
      usedBytes: 4 * 1024 * 1024,
      remainingBytes: 1 * 1024 * 1024,
    });

    expect(wouldExceedFreePortfolioStorageAllowance(currentUsage, 1)).toBe(false);
    expect(wouldExceedFreePortfolioStorageAllowance(currentUsage, 1 * 1024 * 1024)).toBe(false);
  });

  it("rejects an incoming upload that exceeds remaining allowance", () => {
    expect(
      wouldExceedFreePortfolioStorageAllowance(
        usage({
          usedBytes: 4.5 * 1024 * 1024,
          remainingBytes: 0.5 * 1024 * 1024,
        }),
        1 * 1024 * 1024,
      ),
    ).toBe(true);
  });

  it("normalizes operational circuit-breaker and throttle messages without entitlement copy", () => {
    expect(
      normalizePlatformGuardrailMessage(
        new Error("MyLearna is temporarily pausing new family setup. Please try again shortly."),
        "fallback",
      ),
    ).toBe(NEW_FAMILY_ACTIVATION_PAUSED_MESSAGE);

    expect(
      normalizePlatformGuardrailMessage(
        new Error("Media uploads are temporarily unavailable."),
        "fallback",
      ),
    ).toBe(MEDIA_UPLOADS_PAUSED_MESSAGE);

    expect(normalizePlatformGuardrailMessage(new Error("too many requests"), "fallback")).toBe(
      PLATFORM_RATE_LIMIT_MESSAGE,
    );
  });
});
