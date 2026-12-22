import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TERMS } from "../lib/tokens";

const CSS = fs.readFileSync(path.resolve(import.meta.dirname, "global.css"), "utf8");

/** The declarations of the rule whose selector is exactly `selector`, inside `scope` (the top level when empty). */
function rule(selector: string, scope = ""): Record<string, string> {
  let css = CSS;
  if (scope) {
    const start = CSS.indexOf(`${scope} {`);
    if (start < 0) return {};
    const open = CSS.indexOf("{", start);
    let depth = 1;
    let i = open + 1;
    for (; depth > 0 && i < CSS.length; i++) depth += CSS[i] === "{" ? 1 : CSS[i] === "}" ? -1 : 0;
    css = CSS.slice(open + 1, i - 1);
  } else {
    css = CSS.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  }
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectors!.trim().replace(/\s+/g, " ") !== selector) continue;
    return Object.fromEntries(
      body!
        .split(";")
        .map((declaration) => declaration.split(/:(.*)/s).map((part) => part.trim()))
        .filter(([property]) => property)
        .map(([property, value]) => [property!, value!]),
    );
  }
  return {};
}

describe("the coloured term's style", () => {
  it("is small monospace with a little padding and rounded corners", () => {
    expect(rule(".term")).toEqual({
      "font-family": "var(--mono)",
      "font-size": ".88em",
      padding: "1px 5px",
      "border-radius": "4px",
    });
  });

  it.each(TERMS.map((_, i) => i + 1))("colour %i is its term colour on its tint", (n) => {
    expect(rule(`.term[data-colour="${n}"]`)).toEqual({ color: `var(--term-${n})`, background: `var(--tint-${n})` });
  });
});

describe("the margin note's style", () => {
  it("is a small muted note with a rule on its left, in the flow of the text", () => {
    expect(rule(".note")).toEqual({
      "font-family": "var(--sans)",
      "font-size": "13px",
      "line-height": "1.45",
      color: "var(--muted)",
      "border-left": "2px solid var(--rule)",
      "padding-left": "12px",
      margin: "14px 0",
    });
  });

  it("sits beside the text, 28px right of its column, from 1100px", () => {
    expect(rule(".note", "@media (min-width: 1100px)")).toEqual({
      position: "absolute",
      left: "calc(100% + 28px)",
      top: "4px",
      width: "170px",
      margin: "0",
    });
  });

  it("is placed against the block that holds the text", () => {
    expect(rule(".with-note")).toEqual({ position: "relative" });
  });
});

describe("the homepage's style", () => {
  it("sets the hero's lead under the headline, softer and narrower", () => {
    expect(rule(".hero p")).toEqual({ "font-size": "1.1em", "max-width": "34em", margin: "18px 0 0", color: "var(--soft)" });
  });

  it("rules off each section and gives it room", () => {
    expect(rule(".home-section")).toEqual({ padding: "26px 0", "border-top": "1px solid var(--rule)" });
  });

  it("sets the latest guide's title at 1.7em", () => {
    expect(rule(".latest-title")).toEqual({ "font-size": "1.7em", margin: "6px 0 14px" });
  });

  it("lays the popular guides out in two columns, and one on a narrow screen", () => {
    expect(rule(".popular")).toEqual({
      "list-style": "none",
      margin: "0",
      padding: "0",
      display: "grid",
      "grid-template-columns": "1fr 1fr",
      gap: "6px 32px",
    });
    expect(rule(".popular", "@media (max-width: 640px)")).toEqual({ "grid-template-columns": "1fr" });
  });
});
