// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Callback from "./page";
vi.mock("@/lib/familySignOut", () => ({ completeFamilySignOut: vi.fn() }));

const mocks = vi.hoisted(() => ({
  params: new URLSearchParams(),
  router: { replace: vi.fn() },
  exchange: vi.fn(),
  session: vi.fn(),
  remember: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
  useSearchParams: () => mocks.params,
}));
vi.mock("@/lib/supabaseClient", () => ({
  supabase: { auth: { exchangeCodeForSession: mocks.exchange, getSession: mocks.session } },
}));
vi.mock("@/lib/authPendingMarketplaceDestination", () => ({
  rememberPendingMarketplaceDestination: mocks.remember,
}));
vi.mock("@/lib/authAnalytics", () => ({ trackAuthEvent: vi.fn(), markPendingProductEntry: vi.fn() }));

function probe(staff: boolean, family: string) {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({ ready: true, access: { staff, family, guardian: false } }),
      }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.params = new URLSearchParams("code=example");
  mocks.exchange.mockResolvedValue({ error: null });
  mocks.session.mockResolvedValue({ data: { session: { user: { id: "fixture" } } } });
  probe(true, "none");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("exchanges a magic link once, scrubs its code and sends staff to the office MFA gate", async () => {
  window.history.replaceState(null, "", "/auth/callback?code=example");
  render(
    <StrictMode>
      <Callback />
    </StrictMode>,
  );
  await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/authority-service/office"));
  expect(window.location.search).toBe("");
  expect(mocks.exchange).toHaveBeenCalledOnce();
  expect(mocks.router.replace).toHaveBeenCalledOnce();
});
it("retains a family deep link after choosing family and going to setup", async () => {
  probe(true, "settings");
  mocks.params.set("next", "/my-pathways?subject=maths");
  render(<Callback />);
  fireEvent.click(await screen.findByRole("button", { name: "Homeschool" }));
  await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/my-settings"));
  expect(mocks.remember).toHaveBeenCalledWith("/my-pathways?subject=maths");
});
it("reconciles an existing session without assuming a family", async () => {
  mocks.exchange.mockResolvedValue({ error: { message: "PKCE verifier not found" } });
  render(<Callback />);
  await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/authority-service/office"));
});
it("does not enter any workspace if a link is expired", async () => {
  mocks.exchange.mockResolvedValue({ error: { code: "otp_expired", message: "expired" } });
  render(<Callback />);
  await screen.findByRole("alert");
  expect(fetch).not.toHaveBeenCalled();
  expect(mocks.router.replace).not.toHaveBeenCalled();
});
it("offers guidance after successful authentication with no linked access", async () => {
  probe(false, "none");
  render(<Callback />);
  await screen.findByText("No workspace linked yet");
  expect(mocks.router.replace).not.toHaveBeenCalled();
});
