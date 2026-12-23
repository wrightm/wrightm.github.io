import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TOKENS } from "../lib/tokens";

// app/icon.svg is the favicon, by Next's file convention: Michael's initials in the ink colour on
// the paper background, in Newsreader. A favicon cannot load a web font, so the letters are
// outlines, drawn once from the font file and committed. These tests keep its colours the theme's,
// so a change to the theme cannot leave the icon behind.
const ICON = fs.readFileSync(path.join(import.meta.dirname, "icon.svg"), "utf8");
const CSS = fs.readFileSync(path.join(import.meta.dirname, "global.css"), "utf8");

/** The value a custom property is given in global.css. */
function variable(name: string): string | undefined {
  return CSS.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim();
}

/** Every element of the SVG, by tag, with its attributes. */
function elements(): { tag: string; attributes: Record<string, string> }[] {
  return Array.from(ICON.matchAll(/<([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*\/?>/g), ([, tag, attributes]) => ({
    tag: tag!,
    attributes: Object.fromEntries(Array.from(attributes!.matchAll(/([\w:-]+)="([^"]*)"/g), ([, name, value]) => [name!, value!])),
  }));
}

describe("the favicon", () => {
  it("is an SVG with a square view box", () => {
    const [svg] = elements();
    expect(svg!.tag).toBe("svg");
    expect(svg!.attributes.xmlns).toBe("http://www.w3.org/2000/svg");
    const [x, y, width, height] = svg!.attributes.viewBox!.split(" ").map(Number);
    expect([x, y]).toEqual([0, 0]);
    expect(width).toBeGreaterThan(0);
    expect(width).toBe(height);
  });

  it("is a background and the letters' outlines, and nothing else: no text, font, style or link", () => {
    expect(elements().map(({ tag }) => tag)).toEqual(["svg", "rect", "path"]);
    expect(ICON).not.toMatch(/<text|font|<style|href|url\(/i);
    expect(elements()[2]!.attributes.d!.length).toBeGreaterThan(100);
  });

  it("fills the whole view box with the paper colour, the site's background token", () => {
    const [svg, rect] = elements();
    const size = svg!.attributes.viewBox!.split(" ")[2];
    expect(rect!.attributes).toEqual({ width: size, height: size, fill: TOKENS.bg });
    expect(TOKENS.bg).toBe(variable("bg"));
  });

  it("draws the letters in the ink colour, the site's text token", () => {
    const path = elements()[2]!;
    expect(path.attributes.fill).toBe(TOKENS.text);
    expect(TOKENS.text).toBe(variable("text"));
  });

  it("uses those two colours and no other", () => {
    expect(new Set(ICON.match(/#[0-9a-f]{3,8}\b/gi))).toEqual(new Set([TOKENS.bg, TOKENS.text]));
  });
});
