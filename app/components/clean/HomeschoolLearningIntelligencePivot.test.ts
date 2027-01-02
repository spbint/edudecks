import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("Homeschool Learning Intelligence product pivot", () => {
  const homepage = read("app/homeschool/page.tsx");
  const learnerHub = read("app/components/clean/CleanMyLearnaWorkspace.tsx");
  const positioning = read("docs/product/homeschool-learning-intelligence-positioning-v1.md");

  it("connects the public capture example to the portfolio", () => {
    expect(homepage).toContain("{captureHeadline}");
    expect(homepage).toContain("Alex showed 34 using three tens and four ones.");
    expect(homepage).toContain("Explore the demo portfolio");
    expect(positioning).toContain("Planning and calendar capabilities support this loop.");
  });

  it("keeps assessment interpretation distinct from everyday Capture evidence", () => {
    expect(learnerHub).toContain("Everyday learning records add context without changing the judgement automatically.");
    expect(positioning).toContain("A photo, parent observation");
    expect(positioning).toContain("does not automatically establish mastery");
  });

  it("makes uncertainty and next learning visible without a combined score", () => {
    expect(learnerHub).toContain("What remains unknown");
    expect(learnerHub).toContain("Recommended next action");
    expect(homepage).not.toMatch(/overall percentage|percentile|ranking/i);
  });

  it("states the current assessment boundary and progressive rollout", () => {
    expect(learnerHub).toContain("The trusted assessment view is starting with Maths Starting Point — Number &amp; Operations.");
    expect(positioning).toContain("does not produce one overall Maths score");
  });

  it("keeps registration paused and uses demo or sign-in actions", () => {
    expect(homepage).toContain("New registrations remain paused");
    expect(homepage).not.toContain('href="/start-free');
    expect(homepage).toContain('href="/login"');
    expect(homepage).toContain('/demo?source=home-primary-demo');
  });

  it("does not add AI educational judgement or customer write claims", () => {
    expect(homepage).not.toMatch(/AI scoring|AI recommendation|confidence algorithm/i);
    expect(learnerHub).not.toContain("LearningEvidenceResultV1");
    expect(positioning).toContain("does not authorise customer release");
  });

  it("uses fluid grids suitable for phone through desktop widths", () => {
    const styles = read("app/components/public/products.module.css");
    expect(styles).toMatch(/@container\s*\(max-width:\s*690px\)/);
    expect(styles).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(learnerHub).toContain("minmax(min(100%, 130px), 1fr)");
    expect(learnerHub).toContain("overflow-wrap: anywhere");
    expect(learnerHub).toContain(":focus-visible");
  });
});
