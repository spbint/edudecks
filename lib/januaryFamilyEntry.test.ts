// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
const send = vi.hoisted(() => vi.fn().mockResolvedValue({error:null}));
vi.mock("@/lib/supabaseClient", () => ({supabase:{auth:{signInWithOtp:send}}}));
import { sendEmailAuthChallenge } from "./authMagicLink";

describe("January family entry", () => {
  for (const mode of ["login","signup"] as const) {
    for (const delivery of ["otp-code","magic-link"] as const) {
      it(`${mode} via ${delivery} uses the intended account creation policy`, async () => {
        const email = `${mode}-${delivery}@example.invalid`;
        const input = {email,mode,delivery,source:"rehearsal",nextPath:"/my-profile"};
        await sendEmailAuthChallenge(input);
        const {options} = send.mock.calls.at(-1)![0];
        expect(options.shouldCreateUser).toBe(mode === "signup");
        if(mode === "signup") expect(options.data).toMatchObject({user_type:"family",onboarding_state:"new"});
        else expect(options.data).toBeUndefined();
        if(delivery === "magic-link") expect(decodeURIComponent(options.emailRedirectTo)).toContain("/my-profile");
        else expect(options.emailRedirectTo).toBeUndefined();
        const calls = send.mock.calls.length;
        await expect(sendEmailAuthChallenge(input)).rejects.toThrow();
        expect(send).toHaveBeenCalledTimes(calls);
      });
    }
  }
});
