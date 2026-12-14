import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
const url = "https://jgllsqixpfypunnstinl.supabase.co";
it.each([
  ["production","main",url,"private-pilot",true],
  ["production","main",url,"true",false],
  ["production","main",url,"",false],
  ["preview","main",url,"true",false],
  ["production","other",url,"private-pilot",false],
  ["production","main","https://other.supabase.co","private-pilot",false],
] as const)("checks live configuration %s %s %s %s",async (env,branch,backend,flag,allowed) => {
  vi.stubEnv("VERCEL_ENV",env);
  vi.stubEnv("VERCEL_GIT_COMMIT_REF",branch);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL",backend);
  vi.stubEnv("AUTHORITY_ENROLMENT_ENABLED",flag);
  expect((await import("./feature")).authorityEnrolmentEnabled()).toBe(allowed);
});
