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
  user: null as { id: string; email: string } | null,
  password: vi.fn(),
  loadProfile: vi.fn(),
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
  useAuthUser: () => ({ user: mocks.user, loading: false }),
}));
vi.mock("@/lib/supabaseClient", () => ({
  hasSupabaseEnv: true,
  MISSING_PUBLIC_SUPABASE_ENV_MESSAGE: "Missing configuration",
  supabase: {
    auth: {
      verifyOtp: mocks.verifyOtp,
      getSession: mocks.getSession,
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signInWithPassword: mocks.password,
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
vi.mock("@/lib/authPendingMarketplaceDestination", () => ({
  rememberPendingMarketplaceDestination: mocks.rememberPending,
}));
vi.mock("@/lib/familySignOut", () => ({ completeFamilySignOut: vi.fn() }));
vi.mock("@/lib/signupPrefill", () => ({ readSignupPrefill: vi.fn(() => null) }));

import EmailAuthPage from "./EmailAuthPage";

function response(staff = false, family = "ready", guardian = false) {
  return { ok: true, json: async () => ({ ready: true, access: { staff, family, guardian } }) };
}

function submitEmail(email = "founder@example.com") {
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
}

describe("EmailAuthPage OTP login", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_MYLEARNA_EMAIL_AUTH_MODE", "");
    mocks.user = null;
    mocks.replace.mockReset();
    mocks.sendChallenge.mockReset().mockResolvedValue({});
    mocks.sendMagicLink.mockReset();
    mocks.verifyOtp.mockReset().mockResolvedValue({ error: null });
    mocks.getSession.mockReset().mockResolvedValue({ data: { session: { user: { id: "founder" } } } });
    mocks.track.mockReset();
    mocks.loadProfile.mockReset().mockResolvedValue({ profile: { id: "profile" } });
    mocks.rememberPending.mockReset();
    mocks.searchParams = new URLSearchParams("next=%2Ffounder");
    mocks.password
      .mockReset()
      .mockResolvedValue({ data: { session: { user: { id: "user" } } }, error: null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response()));
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reveals the six-digit OTP state after email submission", async () => {
    render(<EmailAuthPage mode="login" />);
    submitEmail();

    expect(await screen.findByRole("heading", { level: 1, name: "Check your email" })).toBeTruthy();
    expect(screen.getAllByText(/Enter the six-digit code sent to/)).toHaveLength(1);
    expect(screen.getByLabelText("Sign-in code")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Verify code" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.queryByLabelText("Email address")).toBeNull();
  });

  it("submits a six-digit OTP, establishes the session, and preserves the Founder destination", async () => {
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    const code = await screen.findByLabelText("Sign-in code");
    fireEvent.change(code, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    await waitFor(() =>
      expect(mocks.verifyOtp).toHaveBeenCalledWith({
        email: "founder@example.com",
        token: "123456",
        type: "email",
      }),
    );
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/founder"), { timeout: 3000 });
    expect(mocks.track).toHaveBeenCalledWith(
      "auth_verification_succeeded",
      expect.objectContaining({ challengeType: "otp_code" }),
    );
    expect(mocks.track).toHaveBeenCalledWith(
      "auth_session_ready",
      expect.objectContaining({ route: "/founder" }),
    );
  });

  it("returns a configured family to My Learna with learner context", async () => {
    mocks.searchParams = new URLSearchParams("next=%2Fmy-learna%3Flearner_id%3Dlearner-a");
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Sign-in code"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/my-learna?learner_id=learner-a"), {
      timeout: 3000,
    });
  });

  it("keeps setup authoritative while retaining the requested My Learna destination", async () => {
    mocks.searchParams = new URLSearchParams("next=%2Fmy-learna");
    vi.mocked(fetch).mockResolvedValue(response(false, "settings") as Response);
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Sign-in code"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/my-settings"), {
      timeout: 3000,
    });
    expect(mocks.rememberPending).toHaveBeenCalledWith("/my-learna");
  });

  it("opens My Day only for a verified, configured family when login has no next value", async () => {
    mocks.searchParams = new URLSearchParams();
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Sign-in code"), {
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
    fireEvent.change(await screen.findByLabelText("Sign-in code"), { target: { value: "654321" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    expect(await screen.findByText(/invalid or has expired/i)).toBeTruthy();
    expect(document.body.textContent).not.toContain("Token has expired");
  });

  it("enforces the resend cooldown and lets the user change email", async () => {
    vi.useFakeTimers();
    render(<EmailAuthPage mode="login" />);
    submitEmail();
    await act(async () => Promise.resolve());

    const cooldownButton = screen.getByRole("button", { name: /Resend in 60s/i });
    expect((cooldownButton as HTMLButtonElement).disabled).toBe(true);
    await act(async () => {
      vi.advanceTimersByTime(60000);
    });
    expect((screen.getByRole("button", { name: "Resend code" }) as HTMLButtonElement).disabled).toBe(
      false,
    );

    fireEvent.click(screen.getByRole("button", { name: "Change email" }));
    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(screen.queryByLabelText("Sign-in code")).toBeNull();
  });

  it("does not reveal whether an email address has an account", async () => {
    mocks.sendChallenge.mockRejectedValueOnce(
      Object.assign(new Error("User not found"), { code: "user_not_found" }),
    );
    render(<EmailAuthPage mode="login" />);
    submitEmail("unknown@example.com");

    expect(await screen.findByLabelText("Sign-in code")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/user not found|couldn't find.*account/i);
  });

  it("takes a staff email code to the authority office without a family step", async () => {
    mocks.searchParams = new URLSearchParams("next=%2Fauthority-service%2Foffice");
    render(<EmailAuthPage mode="login" />);
    expect(screen.getByRole("heading", { name: "Staff sign-in" })).toBeTruthy();
    expect(screen.queryByText(/Homeschool|Create an account/i)).toBeNull();
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "officer@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
    const input = await screen.findByLabelText("Sign-in code");
    expect(mocks.sendChallenge).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "officer@example.test",
        mode: "login",
        nextPath: "/authority-service/office",
      }),
    );
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /Resend in/ }).disabled).toBe(true);
    fireEvent.change(input, { target: { value: "123456" } });
    expect(Array.from(new FormData(input.closest("form")!).entries())).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/authority-service/office"), {
      timeout: 3500,
    });
    expect(mocks.loadProfile).not.toHaveBeenCalled();
    expect(mocks.getSession).toHaveBeenCalled();
    expect(window.sessionStorage.getItem("mylearna.auth.email")).toBeNull();
  });

  it("keeps guardian and staff destinations separate and permits an email correction", async () => {
    mocks.searchParams = new URLSearchParams("next=%2Fauthority-service%2Faccess");
    render(<EmailAuthPage mode="login" />);
    expect(screen.getByRole("heading", { name: "Sign in to Governance" })).toBeTruthy();
    expect(screen.queryByText(/authenticator app/i)).toBeNull();
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "guardian@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
    await screen.findByLabelText("Sign-in code");
    fireEvent.click(screen.getByRole("button", { name: "Change email" }));
    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(window.sessionStorage.getItem("mylearna.auth.nextPath")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Use password instead" }));
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.queryByText("Send sign-in code")).toBeNull();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("keeps the code field on invalid verification without opening the office", async () => {
    mocks.searchParams = new URLSearchParams("next=%2Fauthority-service%2Foffice");
    mocks.verifyOtp.mockResolvedValueOnce({ error: new Error("sensitive diagnostic") });
    render(<EmailAuthPage mode="login" />);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "officer@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
    fireEvent.change(await screen.findByLabelText("Sign-in code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    expect((await screen.findByRole("alert")).textContent).toContain("invalid or has expired");
    expect(screen.getByLabelText("Sign-in code")).toBeTruthy();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain("sensitive diagnostic");
  });

  async function genericLogin() {
    mocks.searchParams = new URLSearchParams();
    render(<EmailAuthPage />);
    expect(screen.getByRole("heading", { name: "Sign in to MyLearna" })).toBeTruthy();
    expect(screen.queryByText(/registration|opens January|capture everyday/i)).toBeNull();
    submitEmail();
    fireEvent.change(await screen.findByLabelText("Sign-in code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    expect(screen.queryByText("Sending code…")).toBeNull();
  }

  it("routes a staff-only account to the MFA gate from the generic button", async () => {
    vi.mocked(fetch).mockResolvedValue(response(true, "none") as Response);
    await genericLogin();
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/authority-service/office"));
    expect(fetch).toHaveBeenCalledWith(
      "/api/auth/session-ready",
      expect.objectContaining({ method: "POST" }),
    );
    expect(mocks.loadProfile).not.toHaveBeenCalled();
    expect(mocks.replace).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["Governance", "/authority-service/office"],
    ["Homeschool", "/my-day"],
  ])("opens %s from the two verified choices", async (label, path) => {
    vi.mocked(fetch).mockResolvedValue(response(true) as Response);
    await genericLogin();
    await screen.findByRole("heading", { name: "Choose your workspace" });
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Homeschool" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Governance" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: label }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith(path));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("rechecks access before acting on a stale workspace choice", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(response(true) as Response)
      .mockResolvedValue(response(false, "none") as Response);
    await genericLogin();
    fireEvent.click(await screen.findByRole("button", { name: "Governance" }));
    await screen.findByRole("heading", { name: "No workspace linked yet" });
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("gives an unassigned account support and retry, with no implicit family or role", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(response(false, "none") as Response);
    await genericLogin();
    await screen.findByText("No workspace linked yet");
    expect(screen.getByRole("link", { name: "Contact MyLearna" }).getAttribute("href")).toBe("/contact");
    expect(screen.queryByText(/create.*family profile/i)).toBeNull();
    expect(mocks.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Check access again" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/my-day"));
    expect(mocks.verifyOtp).toHaveBeenCalledOnce();
  });

  it("retains verified sign-in when a workspace lookup is unavailable", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("private error"));
    await genericLogin();
    await screen.findByText("We couldn’t check your access");
    expect(document.body.textContent).not.toMatch(/private error|invalid or has expired/i);
    expect(mocks.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/my-day"));
  });

  it("applies the same verified routing to password sign-in", async () => {
    mocks.searchParams = new URLSearchParams();
    vi.mocked(fetch).mockResolvedValue(response(true, "none") as Response);
    render(<EmailAuthPage />);
    fireEvent.click(screen.getByRole("button", { name: "Use password instead" }));
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "staff@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "fixture value" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/authority-service/office"));
  });

  it("routes an existing staff session through the same server check without another code", async () => {
    mocks.user = { id: "owner", email: "test@example.test" };
    mocks.searchParams = new URLSearchParams();
    vi.mocked(fetch).mockResolvedValue(response(true, "none") as Response);
    render(<EmailAuthPage />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/authority-service/office"));
    expect(mocks.sendChallenge).not.toHaveBeenCalled();
  });

  it("opens a single eligible workspace as an explicit choice without resending a code", async () => {
    mocks.user={id:"signed-in",email:"example@example.test"};
    mocks.searchParams=new URLSearchParams("workspaces=1");
    render(<EmailAuthPage/>);
    const home=await screen.findByRole("button",{name:"Homeschool"});
    expect(screen.getByText("example@example.test")).toBeTruthy();
    expect(screen.queryByRole("button",{name:"Governance"})).toBeNull();
    expect(mocks.replace).not.toHaveBeenCalled();
    fireEvent.click(home);
    await waitFor(()=>expect(mocks.replace).toHaveBeenCalledWith("/my-day"));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(mocks.sendChallenge).not.toHaveBeenCalled();
  });

  it("rechecks staff membership before switching and withholds revoked roles",async()=>{
    mocks.user={id:"signed-in",email:"example@example.test"};
    mocks.searchParams=new URLSearchParams("workspaces=1");
    vi.mocked(fetch).mockResolvedValueOnce(response(true) as Response);
    render(<EmailAuthPage/>);
    fireEvent.click(await screen.findByRole("button",{name:"Governance"}));
    await screen.findByRole("button",{name:"Homeschool"});
    expect(screen.queryByRole("button",{name:"Governance"})).toBeNull();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it("resumes the same challenge and accepts a formatted code without submitting it",async()=>{
    render(<EmailAuthPage/>);
    submitEmail();
    const field=await screen.findByLabelText("Sign-in code");
    expect(field.getAttribute("autocomplete")).toBe("one-time-code");
    fireEvent.click(screen.getByRole("button",{name:"Change email"}));
    fireEvent.click(screen.getByRole("button",{name:"Enter existing code"}));
    const code=screen.getByLabelText<HTMLInputElement>("Sign-in code");
    fireEvent.paste(code,{clipboardData:{getData:()=>"12x3456"}});
    expect(code.value).toBe("");
    fireEvent.paste(code,{clipboardData:{getData:()=>"123 456"}});
    expect(code.value).toBe("123456");
    expect(mocks.sendChallenge).toHaveBeenCalledOnce();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect([...new FormData(code.closest("form")!).entries()]).toEqual([]);
  });

  it("allows a new challenge after correcting the address",async()=>{
    render(<EmailAuthPage/>);
    submitEmail();
    fireEvent.click(await screen.findByRole("button",{name:"Change email"}));
    submitEmail("corrected@example.test");
    await screen.findByLabelText("Sign-in code");
    expect(mocks.sendChallenge).toHaveBeenCalledTimes(2);
    expect(sessionStorage.getItem("mylearna.auth.email")).toBe("corrected@example.test");
  });
});
