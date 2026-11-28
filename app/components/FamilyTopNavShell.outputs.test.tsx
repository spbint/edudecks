// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/my-day" }));
vi.mock("@/app/components/AuthUserProvider", () => ({ useAuthUser: () => ({ user: null }) }));
vi.mock("@/app/components/FamilyWorkspaceProvider", () => ({ useFamilyWorkspace: () => ({ workspace: { profile: {}, learners: [], storageMode: "local", syncIssue: null }, activeLearner: null }) }));
vi.mock("@/app/components/PreviewBadge", () => ({ default: () => null }));
vi.mock("@/app/components/BrandHomeLink", () => ({ default: () => null }));
vi.mock("@/app/components/FamilyProfileMenu", () => ({ default: () => null }));

import FamilyTopNavShell from "./FamilyTopNavShell";

afterEach(cleanup);

describe("Outputs navigation", () => {
  it("opens the menu and closes it on Escape or an outside click", () => {
    render(<FamilyTopNavShell hideHero><div>Page content</div></FamilyTopNavShell>);
    const button = screen.getByRole("button", { name: /my outputs/i });
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByText("Page content"));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });
});
