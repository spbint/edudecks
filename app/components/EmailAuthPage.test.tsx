// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  sendChallenge: vi.fn(),
  sendMagicLink: vi.fn(),
  verifyOtp: vi.fn(),
  getSession: vi.fn(),
  track: vi.fn(),
  loadProfile: vi.fn(),
  hasSettings: vi.fn(),
  rememberPending: vi.fn(),
  searchParams: new URLSearchParams("next=%2Ffounder"),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: vi.fn() }),
  useSearchParams: () => mocks.searchParams,
}));
vi.mock("@/app/components/PublicSiteShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/app/components/AuthUserProvider", () => ({
  useAuthUser: () => ({ user: null, loading: false }),
}));
vi.mock("@/lib/supabaseClient", () => ({
  hasSupabaseEnv: true,
  MISSING_PUBLIC_SUPABASE_ENV_MESSAGE: "Missing configuration",
  supabase: {
    auth: {
      verifyOtp: mocks.verifyOtp,
      getSession: mocks.getSession,
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
  },
}));
vi.mock("@/lib/authMagicLink", () => ({
  getMagicLinkRetryAfterMs: vi.fn(() => undefined),
  MAGIC_LINK_CLIENT_RESEND_DELAY_MS: 60000,
  mapMagicLinkError: vi.fn(() => "We could not send the sign-in email."),
  sendEmailAuthChallenge: mocks.sendChallenge,
  sendMagicLink: mocks.sendMagicLink,
}));
vi.mock("@/lib/authAnalytics", () => ({
  markPendingProductEntry: vi.fn(),
  resetAuthAttempt: vi.fn(),
  trackAuthEvent: mocks.track,
}));
vi.mock("@/lib/clean/family/client", () => ({ loadCleanFamilyProfile: mocks.loadProfile }));
vi.mock("@/lib/clean/setup/setupFlow", () => ({
  hasRequiredLearningSettings: () => mocks.hasSettings(),
}));
vi.mock("@/lib/authPendingMarketplaceDestination", () => ({
  rememberPendingMarketplaceDestination: mocks.rememberPending,
}));
vi.mock("@/lib/familySignOut", () => ({ completeFamilySignOut: vi.fn() }));


import EmailAuthPage from "./EmailAuthPage";

function submitEmail(email = "founder@example.com") {
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("EmailAuthPage OTP login", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_EMAIL_AUTH_MODE", "");
    mocks.replace.mockReset();
    mocks.sendChallenge.mockReset().mockResolvedValue({});
    mocks.sendMagicLink.mockReset();
    mocks.verifyOtp.mockReset().mockResolvedValue({ error: null });
    mocks.getSession.mockReset().mockResolvedValue({ data: { session: { user: { id: "founder" } } } });
    mocks.track.mockReset();
    mocks.loadProfile.mockReset().mockResolvedValue({ profile: { id: "profile" } });
    mocks.hasSettings.mockReset().mockReturnValue(true);
    mocks.rememberPending.mockReset();
    mocks.searchParams = new URLSearchParams("next=%2Ffounder");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each(["ACT","NSW","NT","QLD","SA","TAS","VIC","WA"])("sends only the selected Australian region %s",async region=>{
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION","open");
    render(<EmailAuthPage mode="signup" />);
    fireEvent.change(screen.getByLabelText("Australian state or territory"),{target:{value:region}});
    submitEmail("family@example.invalid");
    await waitFor(()=>expect(mocks.sendChallenge).toHaveBeenCalledWith(expect.objectContaining({
      signupPrefill:expect.objectContaining({country:"AU",jurisdiction:region,stateOrRegion:region})
    })));
  });
  it.each([["open",""],["open","outside"],["closed","TAS"]])("stops ineligible signup %s %s",(gate,region)=>{
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION",gate);
    render(<EmailAuthPage mode="signup" />);
    fireEvent.change(screen.getByLabelText("Australian state or territory"),{target:{value:region}});
    submitEmail("family@example.invalid");
    fireEvent.submit(screen.getByLabelText("Email address").closest("form")!);
    expect(mocks.sendChallenge).not.toHaveBeenCalled();
    expect(mocks.sendMagicLink).not.toHaveBeenCalled();
  });

  it("starts a new family at Profile after successful signup verification", async () => {
    mocks.searchParams = new URLSearchParams();
    mocks.loadProfile.mockResolvedValue({ profile: null });
    mocks.hasSettings.mockReturnValue(false);
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION","open");
    render(<EmailAuthPage mode="signup" />);
    fireEvent.change(screen.getByLabelText("Australian state or territory"),{target:{value:"TAS"}});
    submitEmail("new-family@example.invalid");
    const field = await screen.findByLabelText("Six-digit sign-in code");
    expect(mocks.sendChallenge).toHaveBeenCalledWith(expect.objectContaining({
      mode: "signup", nextPath: "/my-profile", delivery: "otp-code",
    }));
    fireEvent.change(field, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/my-profile"), { timeout: 3000 });
  });

  it("reveals the six-digit OTP state after email submission", async () => {
    render(<EmailAuthPage mode="login" />);
    submitEmail();

    expect(await screen.findByRole("heading", { level: 1, name: "Enter your sign-in code" })).toBeTruthy();
    expect(screen.getAllByText("We sent a six-digit code to your email.").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Six-digit sign-in code")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Verify code" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByLabelText("Email address")).toBeNull();
  });

  it("submits a six-digit OTP, establishes the session, and preserves the Founder destination", async () => {
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    const code = await screen.findByLabelText("Six-digit sign-in code");
    fireEvent.change(code, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledWith({ email: "founder@example.com", token: "123456", type: "email" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/founder"), { timeout: 3000 });
    expect(mocks.track).toHaveBeenCalledWith("auth_verification_succeeded", expect.objectContaining({ challengeType: "otp_code" }));
    expect(mocks.track).toHaveBeenCalledWith("auth_session_ready", expect.objectContaining({ route: "/founder" }));
  });

  it("returns a configured family to My Learna with learner context", async () => {
    mocks.searchParams = new URLSearchParams(
      "next=%2Fmy-learna%3Flearner_id%3Dlearner-a",
    );
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Six-digit sign-in code"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    await waitFor(
      () =>
        expect(mocks.replace).toHaveBeenCalledWith(
          "/my-learna?learner_id=learner-a",
        ),
      { timeout: 3000 },
    );
  });

  it("keeps setup authoritative while retaining the requested My Learna destination", async () => {
    mocks.searchParams = new URLSearchParams("next=%2Fmy-learna");
    mocks.hasSettings.mockReturnValue(false);
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Six-digit sign-in code"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/my-settings"), {
      timeout: 3000,
    });
    expect(mocks.rememberPending).toHaveBeenCalledWith("/my-learna");
  });

  it("keeps the existing My Day default when login has no next value", async () => {
    mocks.searchParams = new URLSearchParams();
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Six-digit sign-in code"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/my-day"), {
      timeout: 3000,
    });
  });

  it("shows safe invalid-or-expired messaging", async () => {
    mocks.verifyOtp.mockResolvedValueOnce({ error: new Error("Token has expired") });
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Six-digit sign-in code"), { target: { value: "654321" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    expect(await screen.findByText(/invalid or has expired/i)).toBeTruthy();
    expect(document.body.textContent).not.toContain("Token has expired");
  });

  it("does not report a failed resend as delivered", async () => {
    vi.useFakeTimers();
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    await act(async () => Promise.resolve());
    await act(async () => { vi.advanceTimersByTime(60000); });
    mocks.sendChallenge.mockRejectedValueOnce(new Error("rate limited"));
    fireEvent.click(screen.getByRole("button", { name: "Resend code" }));
    await act(async () => Promise.resolve());
    expect(screen.getByRole("alert").textContent).toContain("We could not send your code");
    expect(document.body.textContent).not.toMatch(/a new code has been sent/i);
  });

  it("keeps the same login flow for an unknown email when signup is disabled", async () => {
    mocks.sendChallenge.mockRejectedValueOnce({code:"signup_disabled",message:"Signups not allowed for otp"});
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    expect(await screen.findByLabelText("Six-digit sign-in code")).toBeTruthy();
    expect(document.body.textContent).not.toContain("Signups not allowed");
  });

  it("rejects a used code without opening the family workspace", async () => {
    mocks.verifyOtp.mockResolvedValueOnce({error:{code:"otp_expired"}});
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION","open");
    render(<EmailAuthPage mode="signup" />);
    fireEvent.change(screen.getByLabelText("Australian state or territory"),{target:{value:"TAS"}});
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Six-digit sign-in code"), {target:{value:"123456"}});
    fireEvent.click(screen.getByRole("button",{name:"Verify code"}));
    expect(await screen.findByText(/invalid or has expired/i)).toBeTruthy();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Six-digit sign-in code") as HTMLInputElement).value).toBe("");
  });

  it("distinguishes a missing session from an invalid code", async () => {
    mocks.getSession.mockResolvedValue({ data: {session:null} });
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Six-digit sign-in code"), {target:{value:"123456"}});
    fireEvent.click(screen.getByRole("button",{name:"Verify code"}));
    expect(await screen.findByText(/Your code was accepted/i)).toBeTruthy();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("enforces the resend cooldown and lets the user change email", async () => {
    vi.useFakeTimers();
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    await act(async () => Promise.resolve());

    const cooldownButton = screen.getByRole("button", { name: /Resend available in 60s/i });
    expect((cooldownButton as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { vi.advanceTimersByTime(60000); });
    expect((screen.getByRole("button", { name: "Resend code" }) as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Change email" }));
    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(screen.queryByLabelText("Six-digit sign-in code")).toBeNull();
  });

  it("does not reveal whether an email address has an account", async () => {
    mocks.sendChallenge.mockRejectedValueOnce(Object.assign(new Error("User not found"), { code: "user_not_found" }));
    render(<EmailAuthPage mode="login" />);
    submitEmail("unknown@example.com");

    expect(await screen.findByLabelText("Six-digit sign-in code")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/user not found|couldn't find.*account/i);
  });
});
