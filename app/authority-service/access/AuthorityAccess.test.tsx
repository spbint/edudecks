// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthorityAccess from "./AuthorityAccess";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(), onAuthStateChange: vi.fn(), verifyOtp: vi.fn(), signOut: vi.fn(), rpc: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock("@/lib/supabaseClient", () => ({
  hasSupabaseEnv: true,
  supabase: { rpc: mocks.rpc, auth: {
    onAuthStateChange: mocks.onAuthStateChange, verifyOtp: mocks.verifyOtp, signOut: mocks.signOut,
  } },
}));
vi.mock("@/app/components/MyLearnaIdentity", () => ({ default: () => <span>MyLearna</span> }));

const token = "a".repeat(64);
const guardian = { id: "guardian-id", email: "guardian@example.test" };
const invitation = { authority_name: "Island District", learner_label: "Learner A", expires_at: "2027-01-15T15:00:00Z" };
const enrolment = { id: "case-id", learner_label: "Learner A", authority_name: "Island District" };
type GuardianIdentity = typeof guardian | null;
type SessionCallback = (event: string, session: { user: typeof guardian } | null) => void;
let current: GuardianIdentity;
let authChanged: SessionCallback;
let preview: typeof invitation | null;
let claimed: boolean;
const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  current = null;
  preview = invitation;
  claimed = false;
  window.history.replaceState(null, "", "/authority-service/access#invite=" + token);
  window.sessionStorage.clear();
  vi.stubGlobal("fetch", fetchMock);
  mocks.onAuthStateChange.mockImplementation((callback: SessionCallback) => {
    authChanged = callback;
    callback("INITIAL_SESSION", current ? { user: current } : null);
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  mocks.rpc.mockImplementation(async (operation: string) => {
    switch (operation) {
      case "authority_my_workspaces": return { data: { authorities: [], guardian_enrolments: claimed ? [enrolment] : [] } };
      case "authority_preview_invitation": return { data: preview };
      case "authority_claim_invitation": claimed = true; return { data: enrolment.id };
      default: throw new Error("Unexpected RPC");
    }
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("authority enrolment access", () => {
  it("sends the invitation privately with the verified-email flow and exposes no learner before authentication", async () => {
    fetchMock.mockResolvedValue({ ok: true });
    mocks.verifyOtp.mockResolvedValue({ error: null });
    render(<AuthorityAccess openOffice={false} />);
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("");
    expect(screen.queryByText(invitation.learner_label)).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
    fireEvent.change(await screen.findByLabelText("Email address"), { target: { value: guardian.email } });
    fireEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
    const code = await screen.findByLabelText("Email code");
    expect(fetchMock).toHaveBeenCalledWith("/api/authority-service/sign-in", expect.objectContaining({
      method: "POST", body: JSON.stringify({ email: guardian.email, invitationToken: token }),
    }));
    fireEvent.change(code, { target: { value: "123456" } });
    const authForm = code.closest("form")!;
    expect(authForm.method).toBe("post");
    expect(Array.from(new FormData(authForm).entries())).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledWith({ email: guardian.email, token: "123456", type: "email" }));
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("lets a signed-in guardian review the issuing authority and learner before accepting, then removes the invitation", async () => {
    current = guardian;
    render(<AuthorityAccess openOffice={false} />);
    expect(await screen.findByRole("heading", { name: "Review your invitation" })).toBeTruthy();
    expect(screen.getByText("Authority account holder")).toBeTruthy();
    expect(screen.getByText(invitation.authority_name)).toBeTruthy();
    expect(mocks.rpc).not.toHaveBeenCalledWith("authority_claim_invitation", expect.anything());
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    expect(await screen.findByText("Account holder · Island District")).toBeTruthy();
    expect(mocks.rpc).toHaveBeenCalledWith("authority_claim_invitation", { p_token: token });
    expect(sessionStorage.length).toBe(0);
    expect(screen.queryByRole("button", { name: "Accept invitation" })).toBeNull();
  });

  it("withholds confirmation when the authenticated identity cannot use the invitation", async () => {
    current = guardian;
    preview = null;
    render(<AuthorityAccess openOffice={false} />);
    expect(await screen.findByRole("heading", { name: "This invitation is unavailable for this sign-in" })).toBeTruthy();
    expect(screen.queryByText(invitation.authority_name)).toBeNull();
    expect(screen.queryByRole("button", { name: "Accept invitation" })).toBeNull();
  });

  it("hides the old invitation before a different invitation has been verified", async () => {
    current = guardian;
    render(<AuthorityAccess openOffice={false} />);
    expect(await screen.findByRole("button", { name: "Accept invitation" })).toBeTruthy();
    let resolveSecond!: () => void;
    const secondLookup = new Promise<void>(resolve => { resolveSecond = resolve; });
    mocks.rpc.mockImplementation(async (operation: string) => {
      if (operation === "authority_my_workspaces") return { data: { authorities: [], guardian_enrolments: [] } };
      await secondLookup;
      return { data: null };
    });
    act(() => {
      window.history.replaceState(null, "", "/authority-service/access#invite=" + "b".repeat(64));
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(screen.queryByRole("button", { name: "Accept invitation" })).toBeNull();
    expect(screen.queryByText(invitation.learner_label)).toBeNull();
    await act(async () => resolveSecond());
    expect(await screen.findByRole("heading", { name: "This invitation is unavailable for this sign-in" })).toBeTruthy();
  });

  it("provides the office verification link to staff awaiting MFA without displaying an authority roster", async () => {
    current = guardian;
    window.history.replaceState(null, "", "/authority-service/access");
    mocks.rpc.mockResolvedValue({ data: { authorities: [], guardian_enrolments: [], staff_mfa_required: true } });
    render(<AuthorityAccess openOffice={false} />);
    const office = await screen.findByRole("link", { name: "Open the authority office" });
    expect(office.getAttribute("href")).toBe("/authority-service/office");
    expect(screen.queryByText(invitation.authority_name)).toBeNull();
  });

  it("clears visible learner records immediately on sign-out", async () => {
    current = guardian;
    claimed = true;
    window.history.replaceState(null, "", "/authority-service/access");
    render(<AuthorityAccess openOffice={false} />);
    expect(await screen.findByText("Account holder · Island District")).toBeTruthy();
    act(() => { authChanged("SIGNED_OUT", null); });
    expect(screen.queryByText("Account holder · Island District")).toBeNull();
    expect(screen.getByRole("button", { name: "Send sign-in code" })).toBeTruthy();
  });
});

it("keeps live invitation credentials out of shared sign-in URLs", async () => {
  vi.resetModules();
  vi.doMock("@/lib/authority-enrolment/review-backend", () => ({liveBackend:true, reviewBackend:true}));
  try {
    const LiveAccess = (await import("./AuthorityAccess")).default;
    render(<LiveAccess openOffice />);
    const link = await screen.findByText("Continue to MyLearna sign-in");
    expect(link.getAttribute("href")).toBe("/login?next=%2Fauthority-service%2Faccess");
    expect(window.location.hash).toBe("");
    expect(fetchMock).not.toHaveBeenCalled();
  } finally {
    vi.doUnmock("@/lib/authority-enrolment/review-backend");
    vi.resetModules();
  }
});

describe("staging access through the normal account login", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("@/lib/authority-enrolment/feature");
    vi.doUnmock("@/lib/authority-enrolment/mail.server");
    vi.resetModules();
  });
  async function openPreview(next: string, mailReady = false) {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://owvxggviughmpursepof.supabase.co");
    vi.doMock("@/lib/authority-enrolment/feature", () => ({ authorityEnrolmentEnabled: () => true }));
    vi.doMock("@/lib/authority-enrolment/mail.server", () => ({ mailConfigurationReady: () => mailReady }));
    const Page = (await import("./page")).default;
    render(await Page({ searchParams: Promise.resolve({ next }) }));
  }

  it("routes an officer to the MFA-protected office when preview mail is unavailable", async () => {
    window.history.replaceState(null, "", "/authority-service/access");
    await openPreview("office");
    const link = await screen.findByRole("link", {name: "Continue to MyLearna sign-in"});
    expect(link.getAttribute("href")).toBe("/login?next=%2Fauthority-service%2Foffice");
    expect(mocks.replace).toHaveBeenCalledWith(link.getAttribute("href"));
    expect(screen.queryByRole("button", {name:"Send sign-in code"})).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps an invitation private and returns to family access even with an office hint", async () => {
    await openPreview("/authority-service/office");
    const link = await screen.findByRole("link", {name: "Continue to MyLearna sign-in"});
    expect(link.getAttribute("href")).toBe("/login?next=%2Fauthority-service%2Faccess");
    expect(window.location.hash).toBe("");
    expect(document.body.textContent).not.toContain(token);
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("retains email codes on the configured pilot", async () => {
    await openPreview("", true);
    expect(await screen.findByRole("button", {name: "Send sign-in code"})).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
