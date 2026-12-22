import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FONT, TERMS, TOKENS, contrast, linear } from "./tokens";

// Comments are dropped, so a comment above a rule is not read as part of its selector.
const CSS = fs
  .readFileSync(path.resolve(import.meta.dirname, "..", "app", "global.css"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

/** The value a custom property is given in global.css, or null when it is not set there. */
function variable(name: string): string | null {
  return CSS.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim() ?? null;
}

/** The declarations of the rule whose selector is exactly `selector`, as a property to value map. */
function rule(selector: string): Record<string, string> {
  for (const [, selectors, body] of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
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

const TEXT_PAIRS: [string, string][] = [
  [TOKENS.text, TOKENS.bg],
  [TOKENS.soft, TOKENS.bg],
  [TOKENS.muted, TOKENS.bg],
  [TOKENS.accent, TOKENS.bg],
  [TOKENS.text, TOKENS.card],
  [TOKENS.soft, TOKENS.card],
  [TOKENS.muted, TOKENS.card],
  [TOKENS.accent, TOKENS.card],
  [TOKENS.text, TOKENS.code],
  [TOKENS.mutedOnCode, TOKENS.code],
  ["#ffffff", TOKENS.accent],
  // The figure's Next button: card-coloured text on the accent.
  [TOKENS.card, TOKENS.accent],
  ...TERMS.map(({ text, tint }): [string, string] => [text, tint]),
];

// Parts that are not text need 3:1 against what is next to them (WCAG 1.4.11).
const NON_TEXT_PAIRS: [string, string, string][] = [
  // The focus ring sits on the figure's controls band, which is the card colour.
  ["the focus ring on the card", TOKENS.accent, TOKENS.card],
  ["the focus ring on the page", TOKENS.accent, TOKENS.bg],
];

describe("contrast", () => {
  it.each(NON_TEXT_PAIRS)("%s meets 3:1", (_part, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
  });

  it("fades an end button's colours, not the button, so its focus ring stays at full strength", () => {
    const faded = rule('.ctl button[aria-disabled="true"]');
    expect(faded.opacity).toBeUndefined();
    expect(faded).toEqual({
      color: "color-mix(in srgb, var(--text) 30%, var(--card))",
      "border-color": "color-mix(in srgb, var(--text) 30%, var(--card))",
      cursor: "default",
    });
    expect(rule('.ctl button.primary[aria-disabled="true"]')).toEqual({
      color: "var(--card)",
      background: "color-mix(in srgb, var(--accent) 30%, var(--card))",
      "border-color": "color-mix(in srgb, var(--accent) 30%, var(--card))",
    });
  });

  it.each(TEXT_PAIRS)("%s on %s meets AA", (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("is 21 for black on white", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });

  it("is 1 for a colour on itself", () => {
    expect(contrast("#c8401e", "#c8401e")).toBeCloseTo(1, 5);
  });

  it("is the same whichever colour is the text", () => {
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#14201f", "#f6f8f8")).toBeCloseTo(contrast("#f6f8f8", "#14201f"), 10);
  });

  it("matches the published figure for grey 777 on white, 4.48", () => {
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("weights red, green and blue by their luminance", () => {
    expect(contrast("#ff0000", "#000000")).toBeCloseTo(5.25, 2);
    expect(contrast("#00ff00", "#000000")).toBeCloseTo(15.3, 1);
    expect(contrast("#0000ff", "#000000")).toBeCloseTo(2.44, 2);
  });

  it("treats the darkest channels linearly", () => {
    // Channel 10 of 255 is on the linear side of the sRGB curve: luminance 10/255/12.92.
    const l = 10 / 255 / 12.92;
    expect(contrast("#0a0a0a", "#000000")).toBeCloseTo((l + 0.05) / 0.05, 6);
  });

  it("treats the lightest channels on the curve", () => {
    // Channel 11 of 255 is the first on the curved side.
    const c = 11 / 255;
    const l = ((c + 0.055) / 1.055) ** 2.4;
    expect(contrast("#0b0b0b", "#000000")).toBeCloseTo((l + 0.05) / 0.05, 6);
  });

  it("switches from the straight part of the curve to the curved part at 0.04045, inclusive", () => {
    // Hex colours cannot land on the switch, so this asks for it directly.
    expect(linear(0.04045)).toBe(0.04045 / 12.92);
    expect(linear(0.04046)).toBeCloseTo(((0.04046 + 0.055) / 1.055) ** 2.4, 12);
  });

  it("reads capital letters in a colour", () => {
    expect(contrast("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
  });
});

describe("the tokens", () => {
  it("are the decided colours", () => {
    expect(TOKENS).toEqual({
      bg: "#f6f8f8",
      card: "#fdfefe",
      text: "#14201f",
      soft: "#33403f",
      muted: "#667574",
      mutedOnCode: "#62706f",
      rule: "#d5dedd",
      accent: "#c8401e",
      code: "#edf2f1",
      grid: "#e7eeed",
    });
  });

  it("hold six term colours, each text on its tint", () => {
    expect(TERMS).toEqual([
      { text: "#b1451b", tint: "#f7e3d8" },
      { text: "#22577a", tint: "#dde9f1" },
      { text: "#397654", tint: "#e0efe6" },
      { text: "#6d4c8f", tint: "#ebe3f2" },
      { text: "#8f2d56", tint: "#f4dfe8" },
      { text: "#16696d", tint: "#d9eeee" },
    ]);
  });

  it("have a font stack for each role, each ending in a generic family", () => {
    expect(FONT.serif).toMatch(/^Newsreader, .*, serif$/);
    expect(FONT.sans).toMatch(/^"IBM Plex Sans", .*, sans-serif$/);
    expect(FONT.mono).toMatch(/^"IBM Plex Mono", .*, monospace$/);
  });
});

describe("global.css carries every token", () => {
  const VARIABLES: [string, string][] = [
    ["bg", TOKENS.bg],
    ["card", TOKENS.card],
    ["text", TOKENS.text],
    ["soft", TOKENS.soft],
    ["muted", TOKENS.muted],
    ["muted-on-code", TOKENS.mutedOnCode],
    ["rule", TOKENS.rule],
    ["accent", TOKENS.accent],
    ["code", TOKENS.code],
    ["grid", TOKENS.grid],
    ...TERMS.flatMap(({ text, tint }, i): [string, string][] => [
      [`term-${i + 1}`, text],
      [`tint-${i + 1}`, tint],
    ]),
    ["serif", FONT.serif],
    ["sans", FONT.sans],
    ["mono", FONT.mono],
  ];

  it.each(VARIABLES)("--%s is %s", (name, value) => {
    expect(variable(name)).toBe(value);
  });

  it("names colours only in :root, so every part takes them from the palette", () => {
    const outside = CSS.replace(/:root\s*\{[^}]*\}/, "");
    expect(outside.match(/#[0-9a-f]{3,8}\b/gi)).toBeNull();
  });

  it("sets the page column to 720px and the wide column to 900px", () => {
    expect(CSS).toMatch(/\.wrap\s*\{[^}]*max-width:\s*720px/);
    expect(CSS).toMatch(/\.wide\s*\{[^}]*max-width:\s*900px/);
  });

  it("sets the title in a size that is 52px on wide screens and shrinks on a phone", () => {
    expect(rule("h1")["font-size"]).toBe("clamp(36px, 11vw, 52px)");
  });

  it("breaks a heading's long word rather than overflow", () => {
    expect(rule("h1, h2, h3")["overflow-wrap"]).toBe("break-word");
  });

  it("gives the hero room above and below, and keeps its title to 15em", () => {
    expect(rule(".hero")).toEqual({ padding: "64px 0 34px" });
    expect(rule(".hero h1")).toEqual({ "max-width": "15em" });
  });
});
