import { afterEach, describe, expect, it, vi } from "vitest";

const makeClient = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient: makeClient }));
vi.mock("@/lib/familyEvidence", () => ({ FAMILY_EVIDENCE_STORAGE_BUCKET: "evidence" }));
import { createMediaManagerAdminClient } from "./mediaManager.server";

const branch = "test/fictional-household-20261222";
const staging = "https://owvxggviughmpursepof.supabase.co";

describe("staging media client scope", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    makeClient.mockReset();
  });

  it.each([
    ["production", branch, staging, "test-only"],
    ["preview", "some-other-branch", staging, "test-only"],
    ["preview", branch, "https://other.invalid", "test-only"],
    ["preview", branch, staging, ""],
  ])("rejects a missing or misdirected staging secret (%s, %s, %s)", (env, ref, url, key) => {
    vi.stubEnv("VERCEL_ENV", env);
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", ref);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
    vi.stubEnv("MYLEARNA_STAGING_MEDIA_SECRET", key);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unrelated");
    expect(() => createMediaManagerAdminClient()).toThrow("Staging media configuration is unavailable");
    expect(makeClient).not.toHaveBeenCalled();
  });

  it("selects only the dedicated key on the staging branch", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", branch);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", staging);
    vi.stubEnv("MYLEARNA_STAGING_MEDIA_SECRET", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unrelated");
    createMediaManagerAdminClient();
    expect(makeClient).toHaveBeenCalledWith(staging, "test-only", expect.any(Object));
  });
});
