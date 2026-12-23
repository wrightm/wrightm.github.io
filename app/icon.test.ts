import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TOKENS } from "../lib/tokens";

// app/icon.svg is the favicon, by Next's file convention: a single "M", for Michael, in the ink
// colour on the paper background, in Newsreader. Two letters ("MW") blurred at 16px, so it is one.
// A favicon cannot load a web font, so the letter is an outline, drawn once from the font file and
// committed. These tests keep its colours the theme's,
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

  it("is a background and the letter's outline, and nothing else: no text, font, style or link", () => {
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

  it("draws the letter in the ink colour, the site's text token", () => {
    const path = elements()[2]!;
    expect(path.attributes.fill).toBe(TOKENS.text);
    expect(TOKENS.text).toBe(variable("text"));
  });

  // An outline of "M" in Newsreader is one closed shape; "MW" was two.
  it("draws one letter: a single closed outline", () => {
    const d = elements()[2]!.attributes.d!;
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.match(/Z/g)).toHaveLength(1);
    expect(d.startsWith("M")).toBe(true);
    expect(d.trimEnd().endsWith("Z")).toBe(true);
  });

  // The letter takes the width the two letters had, less a margin, and sits in the middle.
  it("sizes the letter to most of the view box's width, inside it, centred both ways", () => {
    const size = Number(elements()[0]!.attributes.viewBox!.split(" ")[2]);
    const numbers = elements()[2]!.attributes.d!.match(/-?\d*\.?\d+/g)!.map(Number);
    const xs = numbers.filter((_, i) => i % 2 === 0);
    const ys = numbers.filter((_, i) => i % 2 === 1);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    expect(left).toBeGreaterThanOrEqual(1);
    expect(right).toBeLessThanOrEqual(size - 1);
    expect(top).toBeGreaterThanOrEqual(1);
    expect(bottom).toBeLessThanOrEqual(size - 1);
    expect(right - left).toBeGreaterThanOrEqual(size * 0.8);
    expect(Math.abs((left + right) / 2 - size / 2)).toBeLessThanOrEqual(0.5);
    expect(Math.abs((top + bottom) / 2 - size / 2)).toBeLessThanOrEqual(0.5);
  });

  it("uses those two colours and no other", () => {
    expect(new Set(ICON.match(/#[0-9a-f]{3,8}\b/gi))).toEqual(new Set([TOKENS.bg, TOKENS.text]));
  });
});
