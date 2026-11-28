// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <span role="img" aria-label={alt} data-src={src} />,
}));

import MyLearnaIdentity from "./MyLearnaIdentity";

describe("approved MyLearna identity", () => {
  afterEach(cleanup);

  it("uses the approved symbol and wordmark with an optional descriptor", () => {
    const { container, rerender } = render(<MyLearnaIdentity compact />);
    expect(container.querySelector('[data-src="/branding/open-turn.png"]')).toBeTruthy();
    expect(container.querySelector('[data-src="/branding/mylearna-wordmark.png"]')).toBeTruthy();
    expect(screen.getByText("Homeschool")).toBeTruthy();
    rerender(<MyLearnaIdentity descriptor={false} />);
    expect(screen.queryByText("Homeschool")).toBeNull();
  });
});
