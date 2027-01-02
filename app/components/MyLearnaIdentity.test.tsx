// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <span role="img" aria-label={alt} data-src={src} />,
}));

import MyLearnaIdentity, { MyLearnaWordmark } from "./MyLearnaIdentity";

describe("approved MyLearna identity", () => {
  afterEach(cleanup);

  it("uses the approved symbol and wordmark with an optional descriptor", () => {
    const { container, rerender } = render(<MyLearnaIdentity compact />);
    expect(container.querySelector('[data-src="/branding/open-turn.png"]')).toBeTruthy();
    expect(screen.getByText("MyLearna").tagName).toBe("SPAN");
    expect(container.querySelectorAll("[data-src]")).toHaveLength(1);
    expect(screen.getByText("Homeschool")).toBeTruthy();
    rerender(<MyLearnaIdentity descriptor={false} />);
    expect(screen.queryByText("Homeschool")).toBeNull();
    expect(screen.getByText("MyLearna")).toBeTruthy();
    rerender(<MyLearnaIdentity descriptor="Governance" />);
    expect(screen.getByText("Governance")).toBeTruthy();
    expect(screen.getByText("MyLearna")).toBeTruthy();
  });

  it("uses shared Nunito heading typography for the standalone office name", () => {
    render(<MyLearnaWordmark />);
    const name = screen.getByText("MyLearna");
    expect(name.style.fontFamily).toContain("--ml-font");
    expect(name.style.fontFamily).toContain("Nunito");
    expect(name.style.fontWeight).toBe("var(--ml-heading-weight, 700)");
    expect(name.style.letterSpacing).toBe("var(--ml-title-tracking, -.038em)");
    expect(name.style.whiteSpace).toBe("nowrap");
  });
});
