"use client";

import { learnerRemovalMessage } from "@/lib/clean/learners/removal";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCleanFamilyWorkspace } from "@/app/components/clean/CleanFamilyWorkspaceProvider";
import CleanPageIntroVideo from "@/app/components/clean/CleanPageIntroVideo";
import CleanPageGuidance from "@/app/components/clean/CleanPageGuidance";
import V2LoadingState from "@/app/components/clean/design-v2/V2LoadingState";
import {
  GuidanceGettingStartedCard,
  GuidancePageAction,
  GuidanceSetupProgress,
} from "@/app/components/clean/guidance/GuidanceToggle";
import { useGuidance } from "@/app/components/clean/guidance/GuidanceProvider";
import {
  CLEAN_SCHEMA_NOT_INSTALLED_MESSAGE,
  createCleanFamilyProfile,
  normalizeCleanErrorMessage,
} from "@/lib/clean/family/client";
import {
  SIGNUP_AUSTRALIA_JURISDICTIONS,
  getSignupCountryLabel,
  getSignupJurisdictionLabel,
  readSignupPrefill,
  type SignupPrefill,
} from "@/lib/signupPrefill";
import {
  createCleanLearner,
  deleteCleanLearner,
  setDefaultCleanLearner,
  updateCleanLearner,
} from "@/lib/clean/learners/client";
import type { Learner } from "@/lib/clean/learners/types";
import { PAGE_INTRO_VIDEOS } from "@/lib/clean/pageIntroVideos";
import { requestCoachStateRefresh } from "@/lib/clean/coach/coachRefresh";
import { useAuthUser } from "@/app/components/AuthUserProvider";
import { trackProductEvent } from "@/lib/clean/analytics/productAnalytics";
import {
  getGuidedStartStorageKey,
  readGuidedStartState,
  writeGuidedStartState,
} from "@/app/components/clean/guidance/guidedMissions";
import { getLearnerAbuseCeilingState } from "@/lib/clean/entitlements/freeGuardrails";
import { consumePendingMarketplaceDestination } from "@/lib/authPendingMarketplaceDestination";

const shellStyle: React.CSSProperties = {
  minHeight: "auto",
  background: "transparent",
  padding: 0,
};

const wrapStyle: React.CSSProperties = {
  maxWidth: 960,
  margin: "0 auto",
  display: "grid",
  gap: 20,
};

const cardStyle: React.CSSProperties = {
  border: "1px solid #E7EAF2",
  borderRadius: 20,
  background: "#ffffff",
  padding: "clamp(16px, 3vw, 22px)",
  boxShadow: "0 8px 24px rgba(23,32,75,0.06)",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  border: "1px solid #cbd5e1",
  borderRadius: 10,
  padding: "10px 12px",
  fontSize: 14,
};

const buttonStyle: React.CSSProperties = {
  border: "1px solid #6C4DF6",
  background: "#6C4DF6",
  color: "#ffffff",
  borderRadius: 14,
  padding: "10px 14px",
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
};

const secondaryButtonStyle: React.CSSProperties = {
  border: "1px solid #E7EAF2",
  background: "#ffffff",
  color: "#17204B",
  borderRadius: 14,
  padding: "10px 14px",
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
};

const dangerButtonStyle: React.CSSProperties = {
  ...secondaryButtonStyle,
  borderColor: "#fecaca",
  color: "#b91c1c",
};

const subtleButtonStyle: React.CSSProperties = {
  border: "none",
  background: "transparent",
  color: "#475569",
  padding: 0,
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
};

type LearnerDraft = {
  firstName: string;
  preferredName: string;
  surname: string;
  yearLevel: string;
  notes: string;
};

function buildLearnerDraft(learner: Learner): LearnerDraft {
  return {
    firstName: learner.firstName,
    preferredName: learner.preferredName ?? "",
    surname: learner.surname ?? "",
    yearLevel: learner.yearLevel ?? "",
    notes: learner.notes ?? "",
  };
}

function formatLearnerDisplayName(learner: Learner) {
  const givenName = learner.preferredName || learner.firstName;
  const surname = learner.surname?.trim();
  return surname ? `${givenName} ${surname}` : givenName;
}

function formatLearnerYearLevel(yearLevel: string | null | undefined) {
  const clean = String(yearLevel ?? "").trim();
  if (!clean) return "";
  if (/^(year|grade)\b/i.test(clean)) return clean;
  return `Year/Grade ${clean}`;
}

function titleCaseSlug(value: string | null | undefined) {
  const clean = String(value ?? "").trim();
  if (!clean) return "Not set";
  return clean
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function CleanProfileWorkspaceBody() {
  const workspace = useCleanFamilyWorkspace();
  const { enabled: guidanceEnabled, setupStatus, setSetupStatus } = useGuidance();
  const { user } = useAuthUser();
  const router = useRouter();
  const [regionChoice, setFamilyRegion] = useState<string | null>(null);
  const declaration = user?.user_metadata?.mylearna_signup_prefill;
  const familyRegion = regionChoice ?? (declaration?.country === "AU"
    ? SIGNUP_AUSTRALIA_JURISDICTIONS.find(item => item.value === declaration.jurisdiction)?.value ?? ""
    : "");
  const [familyName, setFamilyName] = useState("");
  const [learnerFirstName, setLearnerFirstName] = useState("");
  const [learnerPreferredName, setLearnerPreferredName] = useState("");
  const [learnerYearLevel, setLearnerYearLevel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingLearnerId, setEditingLearnerId] = useState<string | null>(null);
  const [editingLearnerDraft, setEditingLearnerDraft] = useState<LearnerDraft | null>(null);
  const [learnerActionId, setLearnerActionId] = useState<string | null>(null);
  const [signupPrefill, setSignupPrefill] = useState<SignupPrefill | null>(null);
  const [showExtraLearnerForm, setShowExtraLearnerForm] = useState(false);
  const [activationCompleted, setActivationCompleted] = useState(false);
  const signupPrefillApplied = useRef(false);
  const activationViewedRef = useRef(false);
  const activationChoiceSelectedRef = useRef(false);

  useEffect(() => {
    if (!user?.id || typeof window === "undefined") return;
    const stored = readGuidedStartState(window.localStorage, getGuidedStartStorageKey(user.id));
    setActivationCompleted(stored?.status === "completed");
  }, [user?.id]);

  const showActivationFork = Boolean(
    workspace.profile &&
      workspace.learners.length > 0 &&
      !submitting &&
      !error &&
      !activationCompleted,
  );

  useEffect(() => {
    if (!showActivationFork || activationViewedRef.current) return;
    activationViewedRef.current = true;
    trackProductEvent("activation_choice_viewed", { route: "/my-profile", source: "activation_fork" });
  }, [showActivationFork]);

  function chooseActivation(destination: "/my-calendar" | "/my-day") {
    if (!user?.id || typeof window === "undefined" || activationChoiceSelectedRef.current) return;
    activationChoiceSelectedRef.current = true;
    const key = getGuidedStartStorageKey(user.id);
    const stored = readGuidedStartState(window.localStorage, key);
    const guidedActivationActive = stored?.status === "active" && stored.step === "activation-choice";
    writeGuidedStartState(window.localStorage, key, {
      status: "completed",
      step: "complete",
      welcomeDismissed: true,
    });
    setSetupStatus("completed");
    setActivationCompleted(true);
    trackProductEvent("activation_choice_selected", {
      route: "/my-profile",
      source: "activation_fork",
      destination,
    });
    if (guidedActivationActive) {
      const presentation = window.innerWidth <= 720 ? "mobile" : "desktop";
      trackProductEvent("guided_start_step_completed", { mission: "guided-start-family-setup", step: "activation-choice", route: "/my-profile", presentation });
      trackProductEvent("guided_start_completed", { mission: "guided-start-family-setup", step: "complete", route: "/my-profile", presentation });
    }

    if (destination === "/my-day") {
      const pendingMarketplaceDestination =
        consumePendingMarketplaceDestination();
      router.push(pendingMarketplaceDestination || destination);
      return;
    }

    router.push(destination);
  }

  useEffect(() => {
    const prefill = readSignupPrefill();
    setSignupPrefill(prefill);

    if (signupPrefillApplied.current) return;

    if (
      prefill?.fullName &&
      workspace.requiresFamilyCreation &&
      !familyName.trim()
    ) {
      signupPrefillApplied.current = true;
      setFamilyName(`${prefill.fullName}'s family`);
    }
  }, [familyName, workspace.requiresFamilyCreation]);

  const defaultLearnerLabel = useMemo(() => {
    if (!workspace.profile?.defaultLearnerId) return null;
    const learner = workspace.learners.find(
      (item) => item.id === workspace.profile?.defaultLearnerId,
    );
    return learner ? formatLearnerDisplayName(learner) : null;
  }, [workspace.learners, workspace.profile?.defaultLearnerId]);

  const setupContextReady = Boolean(
    workspace.profile?.countryCode && workspace.profile?.curriculumFrameworkId,
  );
  const expectedLearnerCount =
    typeof signupPrefill?.numberOfChildren === "number" && signupPrefill.numberOfChildren > 0
      ? signupPrefill.numberOfChildren
      : null;
  const learnerTargetMet = Boolean(
    expectedLearnerCount && workspace.learners.length >= expectedLearnerCount,
  );
  const learnerAbuseCeilingState = getLearnerAbuseCeilingState(
    workspace.learners.length,
  );
  const shouldShowAddLearnerForm =
    learnerAbuseCeilingState.canAddLearner && (!learnerTargetMet || showExtraLearnerForm);
  const suggestedDefaultLearner =
    workspace.learners.length && !workspace.profile?.defaultLearnerId
      ? workspace.learners[0]
      : null;
  const showDeveloperDetails = process.env.NODE_ENV !== "production";
  const profileSetupTask = workspace.requiresFamilyCreation
    ? "Create family profile"
    : learnerTargetMet
      ? "Review learners and continue to Settings"
      : workspace.learners.length
        ? "Continue to Settings"
        : "Add your first learner";

  const guidanceItems = useMemo(() => {
    if (workspace.requiresFamilyCreation) {
      return [
        {
          key: "why",
          label: "Why this matters",
          title: "Everything starts with one family record",
          description:
            "Your family profile gives MyLearna the shared home base for learners, planning, capture, reports, and outputs.",
        },
        {
          key: "start",
          label: "What to do first",
          title: "Create a simple family name",
          description:
            "A short label such as Smith family is enough. You can keep this practical and update it later if needed.",
          actionHref: "#create-family-profile",
          actionLabel: "Create family profile",
        },
        {
          key: "example",
          label: "Good example",
          title: "Keep the first setup light",
          description:
            "Example: Smith family, then add one learner such as Maya. Preferred name and year level can stay optional.",
        },
      ];
    }

    return [
      {
        key: "why",
        label: "Why this matters",
        title: "Learners and defaults flow through the rest of MyLearna",
        description:
          "The names you set here appear across planning, pathways, capture, portfolio, reports, and outputs.",
      },
      {
        key: "start",
        label: "What to do first",
        title: workspace.learners.length
          ? "Keep one learner ready to use first"
          : "Add the first learner you plan for",
        description: workspace.learners.length
          ? "If one child usually comes first, set them as the default learner so planning and evidence choices feel quicker."
          : "Start with a first name, then add a preferred name or year level only if that helps your records.",
        actionHref: workspace.learners.length ? "#learners" : "#add-learner",
        actionLabel: workspace.learners.length ? "Review learners" : "Add learner",
      },
      {
        key: "example",
        label: "Good example",
        title: "A good learner record stays simple",
        description:
          "Example: Maya, preferred name optional, Year 4 optional. Add notes only when they will genuinely help you later.",
      },
      {
        key: "next",
        label: "Next best step",
        title: setupContextReady
          ? "Move into planning once this looks right"
          : "Choose how to start",
        description: setupContextReady
          ? "Once names and the default learner feel right, head to My Day and start using the learning workflow."
          : "Your family space is ready. Choose whether to plan your Master Week or start with today.",
        actionHref: setupContextReady ? "/my-day" : "#profile-activation-fork",
        actionLabel: setupContextReady ? "Open My Day" : "Choose how to start",
      },
    ];
  }, [setupContextReady, workspace.learners.length, workspace.requiresFamilyCreation]);
  const familyDisplayName = String(workspace.profile?.displayName ?? "").trim();
  const profileHeading = familyDisplayName ? `${familyDisplayName} profile` : "My Profile";
  const firstSetupMode =
    guidanceEnabled && (setupStatus === "not_started" || setupStatus === "active");
  async function handleCreateFamilyProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      if (!SIGNUP_AUSTRALIA_JURISDICTIONS.some(item => item.value === familyRegion)) {
        throw new Error("Select your Australian state or territory to create a family profile.");
      }
      await createCleanFamilyProfile({
        countryCode: "AU",
        jurisdictionCode: familyRegion,
        displayName: familyName,
      });
      setFamilyName("");
      setMessage("Family profile created.");
      await workspace.reload();
      requestCoachStateRefresh("profile-saved", { refreshAlreadyApplied: true });
    } catch (nextError) {
      setError(
        normalizeCleanErrorMessage(
          nextError,
          "We could not create your family profile.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddLearner(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!workspace.profile) return;
    if (!learnerAbuseCeilingState.canAddLearner) {
      setError(learnerAbuseCeilingState.message);
      return;
    }

    setSubmitting(true);
    setMessage(null);
    setError(null);

    try {
      const createdLearner = await createCleanLearner(workspace.profile.id, {
        firstName: learnerFirstName,
        preferredName: learnerPreferredName || null,
        yearLevel: learnerYearLevel || null,
      });
      if (!workspace.profile.defaultLearnerId) {
        await setDefaultCleanLearner(workspace.profile.id, createdLearner.id);
      }
      setLearnerFirstName("");
      setLearnerPreferredName("");
      setLearnerYearLevel("");
      setShowExtraLearnerForm(false);
      setMessage(
        workspace.profile.defaultLearnerId
          ? "Learner added to your family."
          : "Learner added and set as the default learner.",
      );
      await workspace.reload();
      requestCoachStateRefresh("learner-created", { refreshAlreadyApplied: true });
    } catch (nextError) {
      setError(
        normalizeCleanErrorMessage(
          nextError,
          "We could not add the learner to your family.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetDefaultLearner(learnerId: string) {
    if (!workspace.profile) return;

    setSubmitting(true);
    setLearnerActionId(learnerId);
    setMessage(null);
    setError(null);

    try {
      await setDefaultCleanLearner(workspace.profile.id, learnerId);
      setMessage("Default learner updated.");
      await workspace.reload();
      requestCoachStateRefresh("learner-updated", { refreshAlreadyApplied: true });
    } catch (nextError) {
      setError(
        normalizeCleanErrorMessage(
          nextError,
          "We could not update the default learner.",
        ),
      );
    } finally {
      setSubmitting(false);
      setLearnerActionId(null);
    }
  }

  function handleStartLearnerEdit(learner: Learner) {
    setEditingLearnerId(learner.id);
    setEditingLearnerDraft(buildLearnerDraft(learner));
    setMessage(null);
    setError(null);
  }

  function handleCancelLearnerEdit() {
    setEditingLearnerId(null);
    setEditingLearnerDraft(null);
  }

  async function handleSaveLearnerEdit(learnerId: string) {
    if (!workspace.profile || !editingLearnerDraft) return;

    setSubmitting(true);
    setLearnerActionId(learnerId);
    setMessage(null);
    setError(null);

    try {
      await updateCleanLearner(workspace.profile.id, learnerId, {
        firstName: editingLearnerDraft.firstName,
        preferredName: editingLearnerDraft.preferredName || null,
        surname: editingLearnerDraft.surname || null,
        yearLevel: editingLearnerDraft.yearLevel || null,
        notes: editingLearnerDraft.notes || null,
      });
      setEditingLearnerId(null);
      setEditingLearnerDraft(null);
      setMessage("Learner updated.");
      await workspace.reload();
      requestCoachStateRefresh("learner-updated", { refreshAlreadyApplied: true });
    } catch (nextError) {
      setError(
        normalizeCleanErrorMessage(
          nextError,
          "We could not update the learner.",
        ),
      );
    } finally {
      setSubmitting(false);
      setLearnerActionId(null);
    }
  }

  async function handleDeleteLearner(learner: Learner) {
    if (!workspace.profile) return;

    const confirmed = window.confirm(
      "Delete this learner? Save copies first. A shared note or linked media may prevent removal. Linked evidence, portfolio highlights and reports may be permanently lost. Family files, plans and calendar items may remain. For a full deletion request, cancel and email hello@mylearna.com. This cannot be undone.",
    );

    if (!confirmed) return;

    setSubmitting(true);
    setLearnerActionId(learner.id);
    setMessage(null);
    setError(null);

    try {
      await deleteCleanLearner(workspace.profile.id, learner.id);
      if (editingLearnerId === learner.id) {
        setEditingLearnerId(null);
        setEditingLearnerDraft(null);
      }
      setMessage("Learner profile deleted. Some family records and files may remain. Contact hello@mylearna.com to request a full review.");
      try {
        await workspace.reload();
        requestCoachStateRefresh("learner-deleted", { refreshAlreadyApplied: true });
      } catch {
        setError("The learner was deleted, but the list could not refresh. Reload My Profile.");
      }
    } catch (nextError) {
      setError(learnerRemovalMessage(nextError));
    } finally {
      setSubmitting(false);
      setLearnerActionId(null);
    }
  }

  return (
    <div style={shellStyle}>
      <div style={wrapStyle}>
        <style jsx global>{`
          @media (max-width: 720px) {
            .mylearna-profile-intro {
              padding: 16px !important;
            }

            .mylearna-profile-intro p,
            .mylearna-profile-guidance,
            .mylearna-profile-summary {
              display: none !important;
            }

            .mylearna-profile-form-card,
            .mylearna-profile-learners-card {
              padding: 14px !important;
            }

            .mylearna-profile-form-card button,
            .mylearna-profile-learners-card button,
            .mylearna-profile-learners-card a {
              min-height: 44px !important;
            }
          }
        `}</style>
        {!firstSetupMode ? (
          <CleanPageIntroVideo
            config={PAGE_INTRO_VIDEOS.myProfile}
            promptTitle="New to My Profile?"
            promptDescription="See how family details keep learning organised."
          />
        ) : null}

        <section className="mylearna-profile-intro" style={cardStyle}>
          <div style={{ display: "grid", gap: 8 }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: "0.04em",
                color: "#64748b",
              }}
            >
              Family details
            </div>
            <h1 style={{ margin: 0, fontSize: 26, color: "#17204B", fontWeight: 650 }}>{profileHeading}</h1>
            <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
              Keep family details and learner information together here.
            </p>
            <div>
              {!firstSetupMode ? <GuidancePageAction tourId="my-profile" /> : null}
            </div>
          </div>
        </section>

        {setupStatus !== "active" ? (
          <GuidanceSetupProgress
            stepId="profile"
            title="Let's get MyLearna ready for your family."
            body="Add your family and learner details once."
            task={profileSetupTask}
          />
        ) : null}

        {!firstSetupMode ? (
          <div className="mylearna-profile-guidance">
            <GuidanceGettingStartedCard />
          </div>
        ) : null}

        {!firstSetupMode ? (
          <div className="mylearna-profile-guidance">
            <CleanPageGuidance
              title="Family basics"
              copy="Keep learners clear before planning, capture, and reports."
              items={guidanceItems}
            />
          </div>
        ) : null}

        {signupPrefill &&
        !workspace.loading &&
        !workspace.schemaMissing &&
        (!workspace.profile || !workspace.learners.length) ? (
          <section style={{ ...cardStyle, borderColor: "#bfdbfe", background: "#f8fbff" }}>
            <h2 style={{ marginTop: 0, color: "#0f172a" }}>Signup details noted</h2>
            <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
              We can use your signup details to make setup easier, but MyLearna will not
              create learner records automatically.
            </p>
            {signupPrefill.country || signupPrefill.stateOrRegion ? (
              <p style={{ margin: "10px 0 0", color: "#475569", lineHeight: 1.6 }}>
                {signupPrefill.country ? (
                  <>
                    <strong>Country:</strong> {getSignupCountryLabel(signupPrefill.country)}
                  </>
                ) : null}
                {signupPrefill.country && signupPrefill.stateOrRegion ? " · " : ""}
                {signupPrefill.stateOrRegion ? (
                  <>
                    <strong>State or region:</strong>{" "}
                    {getSignupJurisdictionLabel(
                      signupPrefill.country,
                      signupPrefill.stateOrRegion,
                    )}
                  </>
                ) : null}
              </p>
            ) : null}
            {typeof signupPrefill.numberOfChildren === "number" && signupPrefill.numberOfChildren > 0 ? (
              <p style={{ margin: "10px 0 0", color: "#1d4ed8", fontWeight: 800, lineHeight: 1.6 }}>
                {workspace.learners.length >= signupPrefill.numberOfChildren
                  ? `You've added ${workspace.learners.length} of ${signupPrefill.numberOfChildren} learners.`
                  : `You told us you have ${signupPrefill.numberOfChildren} ${
                      signupPrefill.numberOfChildren === 1 ? "child" : "children"
                    }. Add each learner when you are ready.`}
              </p>
            ) : null}
          </section>
        ) : null}

        {workspace.loading ? (
          <V2LoadingState
            title="Preparing your profile"
            body="We are loading your family profile and learner details."
          />
        ) : null}

        {!workspace.loading && workspace.schemaMissing ? (
          <section style={cardStyle}>
            <strong style={{ display: "block", marginBottom: 8 }}>
              {CLEAN_SCHEMA_NOT_INSTALLED_MESSAGE}
            </strong>
            <p style={{ margin: 0, color: "#475569" }}>
              Family details are not ready on this install yet.
            </p>
          </section>
        ) : null}

        {!workspace.loading && !workspace.schemaMissing && workspace.error ? (
          <section style={cardStyle}>
            <strong style={{ display: "block", marginBottom: 8 }}>Workspace error</strong>
            <p style={{ margin: 0, color: "#475569" }}>{workspace.error}</p>
          </section>
        ) : null}

        {!workspace.loading && !workspace.schemaMissing && workspace.requiresFamilyCreation ? (
          <section
            className="mylearna-profile-form-card"
            id="create-family-profile"
            data-guidance-id="profile-family-details"
            style={cardStyle}
          >
            <h2 style={{ marginTop: 0, color: "#0f172a" }}>Create family profile</h2>
            <p style={{ color: "#475569", lineHeight: 1.6 }}>
              No family profile exists yet. Start with a simple family name so MyLearna has a shared home for learners and records.
            </p>
            <form onSubmit={handleCreateFamilyProfile} style={{ display: "grid", gap: 12 }}>
              <div data-guidance-id="profile-family-name">
                <input
                  value={familyName}
                  onChange={(event) => setFamilyName(event.target.value)}
                  placeholder="Example: Smith family"
                  style={inputStyle}
                />
              </div>
              <p style={{ margin: 0, color: "#64748b", lineHeight: 1.6 }}>
                Keep this practical. You can change it later if you want a different family label.
              </p>
              <label>
                Where in Australia does your family live?
                <select required value={familyRegion} style={inputStyle}
                  onChange={event => setFamilyRegion(event.target.value)}>
                  <option value="">Select a state or territory</option>
                  {SIGNUP_AUSTRALIA_JURISDICTIONS.map(item =>
                    <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              <div data-guidance-id="profile-save-profile">
                <button type="submit" style={buttonStyle} disabled={submitting}>
                  {submitting ? "Creating..." : "Create family profile"}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        {!workspace.loading && !workspace.schemaMissing && workspace.profile ? (
          <>
            <section className="mylearna-profile-summary" data-guidance-id="profile-family-details" style={cardStyle}>
              <h2 style={{ marginTop: 0, color: "#0f172a" }}>Family profile</h2>
              <div style={{ display: "grid", gap: 8, color: "#334155" }}>
                <div>
                  <strong>Name:</strong> {workspace.profile.displayName}
                </div>
                <div>
                  <strong>Reporting mode:</strong>{" "}
                  {titleCaseSlug(workspace.profile.reportingMode)}
                </div>
                <div>
                  <strong>Week start:</strong> {titleCaseSlug(workspace.profile.weekStart)}
                </div>
                <div>
                  <strong>Default learner:</strong>{" "}
                  {defaultLearnerLabel ||
                    (workspace.learners.length
                      ? "Choose one learner below to make planning quicker."
                      : "Add a learner first.")}
                </div>
              </div>
            </section>

            <section className="mylearna-profile-learners-card" data-guidance-id="profile-learner-details" style={cardStyle}>
              <h2 style={{ marginTop: 0, color: "#0f172a" }}>Learners</h2>
              {expectedLearnerCount ? (
                <p style={{ marginTop: 0, color: "#1d4ed8", fontWeight: 800, lineHeight: 1.6 }}>
                  {learnerTargetMet
                    ? `You've added ${workspace.learners.length} of ${expectedLearnerCount} learners.`
                    : `You've added ${workspace.learners.length} of ${expectedLearnerCount} learners.`}
                </p>
              ) : null}
              {suggestedDefaultLearner ? (
                <div
                  style={{
                    border: "1px solid #bfdbfe",
                    borderRadius: 14,
                    background: "#eff6ff",
                    padding: 14,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <div style={{ display: "grid", gap: 4 }}>
                    <strong style={{ color: "#0f172a" }}>Choose a default learner</strong>
                    <span style={{ color: "#475569", lineHeight: 1.5 }}>
                      This makes planning and evidence forms quicker to use.
                    </span>
                  </div>
                  <button
                    type="button"
                    style={secondaryButtonStyle}
                    disabled={submitting}
                    onClick={() => void handleSetDefaultLearner(suggestedDefaultLearner.id)}
                  >
                    Set {formatLearnerDisplayName(suggestedDefaultLearner)} as default
                  </button>
                </div>
              ) : null}
              {workspace.learners.length ? (
                <div id="learners" style={{ display: "grid", gap: 12 }}>
                  {workspace.learners.map((learner) => {
                    const isDefault = workspace.profile?.defaultLearnerId === learner.id;
                    const isEditing = editingLearnerId === learner.id;
                    const isBusy = submitting && learnerActionId === learner.id;

                    return (
                      <div
                        key={learner.id}
                        style={{
                          border: "1px solid #e2e8f0",
                          borderRadius: 14,
                          padding: 14,
                          display: "grid",
                          gap: 12,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                          <div>
                            <strong>{formatLearnerDisplayName(learner)}</strong>
                            {learner.yearLevel ? (
                              <span style={{ color: "#64748b" }}>
                                {" "}
                                - {formatLearnerYearLevel(learner.yearLevel)}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {isEditing && editingLearnerDraft ? (
                          <div style={{ display: "grid", gap: 10 }}>
                            <input
                              value={editingLearnerDraft.firstName}
                              onChange={(event) =>
                                setEditingLearnerDraft((current) =>
                                  current
                                    ? { ...current, firstName: event.target.value }
                                    : current,
                                )
                              }
                              placeholder="Example: Maya"
                              style={inputStyle}
                            />
                            <input
                              value={editingLearnerDraft.preferredName}
                              onChange={(event) =>
                                setEditingLearnerDraft((current) =>
                                  current
                                    ? { ...current, preferredName: event.target.value }
                                    : current,
                                )
                              }
                              placeholder="Preferred name (optional)"
                              style={inputStyle}
                            />
                            <input
                              value={editingLearnerDraft.surname}
                              onChange={(event) =>
                                setEditingLearnerDraft((current) =>
                                  current
                                    ? { ...current, surname: event.target.value }
                                    : current,
                                )
                              }
                              placeholder="Surname (optional)"
                              style={inputStyle}
                            />
                            <input
                              value={editingLearnerDraft.yearLevel}
                              onChange={(event) =>
                                setEditingLearnerDraft((current) =>
                                  current
                                    ? { ...current, yearLevel: event.target.value }
                                    : current,
                                )
                              }
                              placeholder="Example: Year 4 / Grade 3"
                              style={inputStyle}
                            />
                            <textarea
                              value={editingLearnerDraft.notes}
                              onChange={(event) =>
                                setEditingLearnerDraft((current) =>
                                  current
                                    ? { ...current, notes: event.target.value }
                                    : current,
                                )
                              }
                              placeholder="Optional notes that help you remember this learner's context"
                              style={{ ...inputStyle, minHeight: 100, resize: "vertical" }}
                            />
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                              <button
                                type="button"
                                style={buttonStyle}
                                disabled={isBusy}
                                onClick={() => void handleSaveLearnerEdit(learner.id)}
                              >
                                {isBusy ? "Saving..." : "Save"}
                              </button>
                              <button
                                type="button"
                                style={secondaryButtonStyle}
                                disabled={isBusy}
                                onClick={handleCancelLearnerEdit}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                              <button
                                type="button"
                                style={secondaryButtonStyle}
                                disabled={submitting}
                                onClick={() => handleStartLearnerEdit(learner)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                style={dangerButtonStyle}
                                disabled={isBusy}
                                onClick={() => void handleDeleteLearner(learner)}
                              >
                                {isBusy ? "Deleting..." : "Delete"}
                              </button>
                            </div>

                            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                              <div style={{ color: "#64748b", fontSize: 13 }}>
                                {isDefault ? "Default learner" : "Optional default learner"}
                              </div>
                              {isDefault ? (
                                <span style={{ color: "#1d4ed8", fontSize: 13, fontWeight: 700 }}>
                                  Default learner
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  style={subtleButtonStyle}
                                  disabled={isBusy}
                                  onClick={() => void handleSetDefaultLearner(learner.id)}
                                >
                                  Make default
                                </button>
                              )}
                            </div>

                            {showDeveloperDetails ? (
                            <details>
                              <summary style={{ color: "#64748b", fontSize: 12, cursor: "pointer" }}>
                                Debug details
                              </summary>
                              <div style={{ color: "#64748b", fontSize: 12, marginTop: 8 }}>
                                Learner ID: {learner.id}
                              </div>
                            </details>
                            ) : null}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  style={{
                    border: "1px dashed #cbd5e1",
                    borderRadius: 14,
                    padding: 14,
                    display: "grid",
                    gap: 8,
                  }}
                >
                  <strong style={{ color: "#0f172a" }}>Start with one learner</strong>
                  <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
                    No learners exist yet. Add one first name now, then
                    come back later for extra detail only if it helps.
                  </p>
                  <p style={{ margin: 0, color: "#64748b", lineHeight: 1.6 }}>
                    Good first example: Maya, preferred name optional, Year 4 optional.
                  </p>
                </div>
              )}
            </section>

            {shouldShowAddLearnerForm ? (
            <section id="add-learner" data-guidance-id="profile-add-learner" style={cardStyle}>
              <h2 style={{ marginTop: 0, color: "#0f172a" }}>Add learner</h2>
              <p style={{ marginTop: 0, color: "#475569", lineHeight: 1.6 }}>
                Add only what helps right now. A first name is enough to begin planning.
              </p>
              <form onSubmit={handleAddLearner} style={{ display: "grid", gap: 12 }}>
                <div data-guidance-id="profile-learner-first-name" style={{ display: "grid", gap: 6 }}>
                  <label style={{ color: "#334155", fontSize: 13, fontWeight: 800 }}>
                    Learner first name
                  </label>
                  <input
                    value={learnerFirstName}
                    onChange={(event) => {
                      setLearnerFirstName(event.target.value);
                      if (error?.toLowerCase().includes("learner first name")) {
                        setError(null);
                      }
                    }}
                    placeholder="Example: Maya"
                    style={inputStyle}
                  />
                </div>
                <div style={{ display: "grid", gap: 6 }}>
                  <label style={{ color: "#334155", fontSize: 13, fontWeight: 800 }}>
                    Preferred name, if different
                  </label>
                  <input
                    value={learnerPreferredName}
                    onChange={(event) => setLearnerPreferredName(event.target.value)}
                    placeholder="Preferred name, if different"
                    style={inputStyle}
                  />
                </div>
                <div style={{ display: "grid", gap: 6 }}>
                  <label style={{ color: "#334155", fontSize: 13, fontWeight: 800 }}>
                    Year / grade level
                  </label>
                  <input
                    value={learnerYearLevel}
                    onChange={(event) => setLearnerYearLevel(event.target.value)}
                    placeholder="Example: Year 4 / Grade 3"
                    style={inputStyle}
                  />
                </div>
                <div data-guidance-id="profile-add-learner-button">
                  <button type="submit" style={buttonStyle} disabled={submitting}>
                    {submitting ? "Saving..." : "Add learner"}
                  </button>
                </div>
              </form>
            </section>
            ) : (
              <section id="add-learner" data-guidance-id="profile-add-learner" style={cardStyle}>
                <h2 style={{ marginTop: 0, color: "#0f172a" }}>
                  {learnerAbuseCeilingState.canAddLearner
                    ? "Learners are ready for now"
                    : "Need support to add learners"}
                </h2>
                <p style={{ marginTop: 0, color: "#475569", lineHeight: 1.6 }}>
                  {learnerAbuseCeilingState.canAddLearner
                    ? "You've added the number of learners you told us about. You can add another learner later if your setup changes."
                    : learnerAbuseCeilingState.message}
                </p>
                {learnerAbuseCeilingState.canAddLearner ? (
                  <button
                    type="button"
                    style={secondaryButtonStyle}
                    onClick={() => setShowExtraLearnerForm(true)}
                  >
                    Add another learner if needed
                  </button>
                ) : null}
              </section>
            )}

            {showActivationFork ? (
              <section data-guidance-id="profile-activation-fork" style={cardStyle}>
                <h2 style={{ marginTop: 0, color: "#0f172a" }}>Your family space is ready</h2>
                <p style={{ marginTop: 0, color: "#475569", lineHeight: 1.6 }}>
                  Choose how you want to begin. You can change this later.
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: 14 }}>
                  <div style={{ border: "2px solid #6C4DF6", borderRadius: 16, padding: 16, background: "#faf9ff", display: "grid", gap: 10 }}>
                    <div style={{ color: "#6C4DF6", fontSize: 12, fontWeight: 850, textTransform: "uppercase", letterSpacing: "0.06em" }}>Recommended</div>
                    <h3 style={{ margin: 0, color: "#17204B", fontSize: 18 }}>Plan our Master Week</h3>
                    <p style={{ margin: 0, color: "#475569", lineHeight: 1.55 }}>Set up the rhythm you normally follow so My Day has some structure.</p>
                    <button type="button" onClick={() => chooseActivation("/my-calendar")} style={{ ...buttonStyle, minHeight: 48 }}>Plan our Master Week</button>
                  </div>
                  <div style={{ border: "1px solid #E7EAF2", borderRadius: 16, padding: 16, background: "#ffffff", display: "grid", gap: 10 }}>
                    <h3 style={{ margin: 0, color: "#17204B", fontSize: 18 }}>Start with today</h3>
                    <p style={{ margin: 0, color: "#475569", lineHeight: 1.55 }}>Skip weekly setup for now and go straight to today&apos;s learning.</p>
                    <button type="button" onClick={() => chooseActivation("/my-day")} style={{ ...secondaryButtonStyle, minHeight: 48 }}>Start with today</button>
                  </div>
                </div>
              </section>
            ) : null}
          </>
        ) : null}

        {message ? (
          <section style={cardStyle}>
            <p style={{ margin: 0, color: "#0f766e" }}>{message}</p>
          </section>
        ) : null}

        {error ? (
          <section style={cardStyle}>
            <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p>
          </section>
        ) : null}
      </div>
    </div>
  );
}

export default function CleanProfileWorkspace() {
  return <CleanProfileWorkspaceBody />;
}
