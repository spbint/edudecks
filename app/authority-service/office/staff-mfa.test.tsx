// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StaffMfa from "./staff-mfa";

const mfa = vi.hoisted(() => ({ listFactors: vi.fn(), enroll: vi.fn(), challengeAndVerify: vi.fn() }));
vi.mock("@/lib/supabaseClient", () => ({ supabase: { auth: { mfa } } }));

describe("staff authenticator verification", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  afterEach(cleanup);

  it("requires explicit setup for a first factor and shows only the current setup material", async () => {
    mfa.listFactors.mockResolvedValue({ data: { totp: [], all: [] } });
    mfa.enroll.mockResolvedValue({ data: { id: "new-factor", totp: { qr_code: "data:image/svg+xml,qr", secret: "sample-key" } } });
    render(<StaffMfa />);
    const setup = await screen.findByRole("button", { name: "Set up authenticator" });
    expect(mfa.enroll).not.toHaveBeenCalled();
    fireEvent.click(setup);
    expect(await screen.findByRole("img", { name: "Authenticator setup QR code" })).toBeTruthy();
    expect(mfa.enroll).toHaveBeenCalledOnce();
  });

  it("verifies an existing factor and gives an actionable response to a wrong code", async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [{ status: "verified" }], totp: [{ id: "existing-factor" }] } });
    mfa.challengeAndVerify.mockResolvedValue({ error: { message: "provider detail" } });
    render(<StaffMfa />);
    const input = await screen.findByLabelText("Authenticator code");
    fireEvent.change(input, { target: { value: "123456" } });
    const form = input.closest("form")!;
    expect(form.method).toBe("post");
    expect(Array.from(new FormData(form).entries())).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Verify and open register" }));
    expect(await screen.findByText(/could not be verified/)).toBeTruthy();
    expect(mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: "existing-factor", code: "123456" });
    expect(mfa.enroll).not.toHaveBeenCalled();
  });

  it("does not offer a new first factor to a staff account with another verified method", async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [{ status: "verified", factor_type: "phone" }], totp: [] } });
    render(<StaffMfa />);
    expect(await screen.findByText(/Contact your authority administrator/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Set up authenticator" })).toBeNull();
    expect(mfa.enroll).not.toHaveBeenCalled();
  });
});
