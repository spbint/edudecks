// @vitest-environment jsdom
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";

const css = (path: string) => readFileSync(path, "utf8");
const digest = (path: string) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

afterEach(() => {
  document.head.replaceChildren();
  document.body.replaceChildren();
});

it("uses the original Nunito and blue symbol approved for both products", () => {
  expect(digest("public/fonts/nunito-latin.woff")).toBe(
    "51c71762254ea3542f583871e5f14520e4c4c1b357ad490c3cdc477e65c081c5",
  );
  expect(digest("public/branding/open-turn.png")).toBe(
    "fd0ccf64e16ed3e71c7c7f3b4e00fe99552b05ef671e255454016386626f4201",
  );
  const font = css("app/globals.css").match(/@font-face\s*\{[^}]*nunito-latin\.woff[^}]*\}/)?.[0];
  expect(font).toMatch(/font-family:\s*["']?Nunito/);
  expect(font).toMatch(/font-weight:\s*200 1000/);
});

it("keeps the face on workspace text and controls when the viewer restyles the body", () => {
  const sheet = document.createElement("style");
  sheet.textContent = css("app/mylearna.css");
  document.head.append(sheet);
  const style = getComputedStyle(document.documentElement);
  expect(style.getPropertyValue("--ml-font").trim()).toMatch(/^Nunito,/);
  for (const [key, value] of Object.entries({
    "--ml-heading-weight": "700",
    "--ml-body-weight": "400",
    "--ml-control-weight": "650",
    "--ml-title-tracking": "-.038em",
    "--ml-governance-teal": "#08695f",
    "--ml-family-blue": "#2055c7",
  })) {
    expect(style.getPropertyValue(key).trim()).toBe(value);
  }
  // jsdom drops the priority when serialising a var() declaration.
  expect(sheet.textContent).toMatch(/font-family:\s*var\(--ml-font\)\s*!important/);
  const rules = Array.from(sheet.sheet!.cssRules).filter(
    (r): r is CSSStyleRule => "selectorText" in r && "style" in r,
  );
  const protectedByRule = (node: Element) =>
    rules.some((r) => r.style.getPropertyValue("font-family").includes("--ml-font") &&
      node.matches(r.selectorText));
  for (const wrapper of ['data-ml-ui="officer"', 'data-ml-ui="planner"', 'class="mylearna-v2-shell"']) {
    document.body.innerHTML = `<main ${wrapper}><h1>Title</h1><p>Details</p>
      <button>Move</button><input><textarea></textarea><pre><span>code</span></pre></main>`;
    for (const el of document.querySelectorAll("h1,p,button,input,textarea")) {
      expect(protectedByRule(el)).toBe(true);
    }
    expect(protectedByRule(document.querySelector("pre span")!)).toBe(false);
  }
});
