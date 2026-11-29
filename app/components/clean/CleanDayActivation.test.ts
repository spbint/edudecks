import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "app/components/clean/CleanDayWorkspace.tsx"), "utf8");

describe("My Day activation safeguards", () => {
  it("uses the shared companion breakpoint while preserving the desktop first-value presentation", () => {
    expect(source).toContain("mylearna-day-first-value");
    expect(source).toContain("@media (min-width: 768px)");
    expect(source).toContain("@media (max-width: 767px)");
    expect(source).toContain("useMobileCompanion");
    expect(source).toContain("<MobileTodayContent");
    expect(source).not.toMatch(/window\.innerWidth|navigator\.userAgent/);
  });

  it("preserves existing My Day, Calendar and Quick Capture routes", () => {
    expect(source).toContain('const calendarPathBase =');
    expect(source).toContain('const capturePathBase =');
    expect(source).toContain('href={calendarPathBase}');
    expect(source).toContain('mode: "quick"');
  });

  it("uses the shared Quick Add form for activation and mature My Day", () => {
    expect(source).toContain("function renderQuickAddForm()");
    expect(source).toContain("mylearna-day-quick-add-form");
    expect(source).toContain("onClick={openQuickAdd}");
    expect(source).toContain("Add to My Day");
    expect(source).toContain("onClick={closeQuickAdd}");
    expect(source.match(/function renderQuickAddForm\(\)/g)).toHaveLength(1);
  });

  it("keeps the same first-value flow on mobile", () => {
    expect(source).toContain("mylearna-day-mature-content");
    expect(source).toContain("mylearna-day-mature-content-populated_day");
    expect(source).toContain("Capture something you already did");
    expect(source).toContain("Open My Calendar");
  });

  it("does not derive an activation state until setup and selected-day data resolve", () => {
    expect(source).toContain("!workspace.setupLoading");
    expect(source).toContain("itemsResolvedKey === dayPrimaryKey");
    expect(source).toContain("!itemsLoading");
    expect(source).toContain('data-testid="my-day-primary-loading-state"');
    expect(source).toContain("myDayPresentationState ? (");
  });

  it("offers capture before planning in the first-value panel", () => {
    const start = source.indexOf('{myDayPresentationState === "READY_FOR_FIRST_VALUE" ? (');
    const panel = source.slice(start, source.indexOf('{false ? (', start));
    expect(panel).toContain("Today’s learning");
    expect(panel).not.toContain("Today&apos;s learning");
    expect(panel).toContain("Keep a note about something you did together, or plan what comes next.");
    expect(panel.indexOf("Capture a learning moment")).toBeLessThan(panel.indexOf("Plan an activity"));
    expect(panel.indexOf("Plan an activity")).toBeLessThan(panel.indexOf("Plan our Master Week"));
    expect(panel).toContain("...primaryButtonStyle");
    expect(panel).toContain("style={secondaryButtonStyle}");
    expect(source).toContain("Learning on this day");
    expect(source).toContain("Add something for today");
    expect(source).toContain("Add something for this day");
    expect(source).toContain("Plan our Master Week");
    expect(source).toContain('href={calendarPathBase}');
    expect(source).not.toContain('href="/my-settings/planning"');
    expect(source).toContain("Capture something you already did");
    expect(source).toContain('trackFirstValueChoice("add-today")');
    expect(source).toContain('trackFirstValueChoice("capture")');
    expect(source).toContain('trackFirstValueChoice("plan-master-week")');
    expect(source).toContain('myDayPresentationState === "RETURNING_EMPTY"');
  });

  it("keeps first value local, dated and learner-aware", () => {
    expect(source).toContain("plannedDate: selectedDate");
    expect(source).toContain('sourceType: "manual"');
    expect(source).toContain("setItems((current) => [...current, createdItem])");
    expect(source).toContain("setExpandedItemIds([createdItem.id])");
    expect(source).toContain('setQuickAddMessage(`“${title}” added to My Day.`)');
    expect(source).toContain("defaultQuickAddLearnerId");
    expect(source).toContain("accountSetup.activeLearnerId");
    expect(source).toContain('"Whole family"');
    expect(source).toContain("source: \"my_day_journal\", returnTo: mobileDayReturnHref");
    expect(source).toContain('params.set("returnTo", buildDayPath(selectedDate))');
  });

  it("keeps daily navigation available for resolved returning and populated days", () => {
    expect(source).toContain("mylearna-day-essential-navigator");
    expect(source).toContain('myDayPresentationState === "RETURNING_EMPTY" || myDayPresentationState === "POPULATED_DAY"');
    expect(source).toContain("Go to previous day");
    expect(source).toContain("Go to next day");
    expect(source).toContain("buildDayPath(today)");
  });
});
