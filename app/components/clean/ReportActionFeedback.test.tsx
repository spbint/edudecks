// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReportActionFeedback } from "./ReportActionFeedback";

afterEach(cleanup);

describe("report action announcements", () => {
  it("updates existing live regions, prioritises errors and clears stale text", () => {
    const view = (message: string | null, actionError: string | null) =>
      <ReportActionFeedback message={message} actionError={actionError} cardStyle={{ padding: 20 }} />;
    const { rerender } = render(view(null, null));
    const status = screen.getByRole("status");
    const alert = screen.getByRole("alert");
    for (const region of [status, alert]) {
      expect(region.textContent).toBe("");
      expect(region.getAttribute("aria-atomic")).toBe("true");
      expect(region.style.position).toBe("absolute");
    }
    rerender(view("Report saved.", null));
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toBe("Report saved.");
    expect(status.style.padding).toBe("20px");
    rerender(view("Report saved.", "Save failed."));
    expect(screen.getByRole("alert")).toBe(alert);
    expect(alert.textContent).toBe("Save failed.");
    expect(status.textContent).toBe("");
    rerender(view(null, null));
    expect(alert.textContent).toBe("");
    rerender(view(null, "Save failed."));
    expect(alert.textContent).toBe("Save failed.");
  });
});
