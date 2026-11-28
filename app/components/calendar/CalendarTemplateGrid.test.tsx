// @vitest-environment jsdom
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CalendarTemplateGrid } from "./CalendarTemplateOverviewComponents";

describe("calendar template grid", () => {
  it("adds a slot for the chosen weekday and time of day", () => {
    const onAddSlot = vi.fn();
    render(<CalendarTemplateGrid slots={[]} onSelectSlot={vi.fn()} onAddSlot={onAddSlot} />);

    fireEvent.click(screen.getByRole("button", { name: "Add Tuesday afternoon slot" }));
    expect(onAddSlot).toHaveBeenCalledWith({ dayOfWeek: 2, startTime: "14:00" });
  });
});
