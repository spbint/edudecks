import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "app/components/clean/CleanReportsWorkspace.tsx"), "utf8");

describe("family report feedback", () => {
  it("announces a successful report action politely", () => {
    expect(source).toMatch(/<p role="status"[^>]*>\{message\}<\/p>/);
  });

  it("announces a failed report action as an alert", () => {
    expect(source).toMatch(/<p role="alert"[^>]*>\{actionError\}<\/p>/);
  });

  it("checks portfolio errors before deciding there is no evidence", () => {
    const loading = source.indexOf("{portfolioLoading ?");
    const error = source.indexOf(") : portfolioError ?", loading);
    const items = source.indexOf(") : portfolioItems.length ?", loading);
    const empty = source.indexOf("No report-ready learning records were found", loading);
    expect(loading).toBeGreaterThan(-1);
    expect(error).toBeGreaterThan(loading);
    expect(items).toBeGreaterThan(error);
    expect(empty).toBeGreaterThan(items);
    expect(source.slice(error, items)).toContain("{portfolioError}");
  });
});
