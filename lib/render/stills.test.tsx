// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FIXTURE_GUIDES, loadTrace } from "../figures/load";
import { FIGURES } from "../figures/registry";
import { contrast, FONT, TERMS, TOKENS } from "../tokens";
import type { Trace } from "../trace/types";
import { NOTEBOOK } from "./hash-table/palette";
import { PROBE_KIND } from "../../test/figures";
import { chunks, renderStill, wrap } from "./stills";

afterEach(() => {
  vi.restoreAllMocks();
});

const put = loadTrace("hash-table/put", FIXTURE_GUIDES);

function parse(svg: string): Document {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return doc;
}

/** The lines of a text block, joined as a reader reads them. */
const textOf = (text: Element) => Array.from(text.querySelectorAll("tspan"), (t) => t.textContent).join(" ");

/** The still's own text blocks: title, caption lines and note, not the drawing's labels. */
function blocks(doc: Document) {
  return Array.from(doc.documentElement.querySelectorAll(":scope > g > text"));
}

// Markup characters, quotes, a backslash and a non-ASCII letter.
const awkward = `a<b&"c"\\ü`;

const awkwardTrace: Trace = {
  version: 1,
  id: "test/awkward",
  title: `Keys & <markup>`,
  kind: "hash-table",
  layout: "chains",
  steps: [
    {
      caption: `put(${awkward}) lands in\nbucket 0 & stays.`,
      source: null,
      state: {
        capacity: 2,
        size: 1,
        threshold: 1,
        buckets: [[{ id: "k:x", key: awkward, value: "v", hash: "0x0" }], []],
        focus: { bucket: 0, node: "k:x" },
        pipeline: { key: awkward, hashCode: "0x00000001", spread: "0x00000001", index: 0 },
      },
    },
  ],
};

/** A drawing that is just a 500 by 100 box, so the still's measurements are the still's own. */
function fakeDrawing() {
  return vi
    .spyOn(FIGURES["hash-table"], "drawing")
    .mockReturnValue(createElement("svg", { viewBox: "-8 -8 500 100", "data-marker": "drawn" }));
}

const shortTrace: Trace = {
  ...awkwardTrace,
  title: "Short",
  steps: [{ ...awkwardTrace.steps[0]!, caption: "Brief." }],
};

describe("renderStill", () => {
  it("is a standalone SVG document titled with the trace's title", () => {
    const svg = renderStill(put);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.endsWith("</svg>\n")).toBe(true);
    const doc = parse(svg);
    expect(doc.documentElement.getAttribute("xmlns")).toBe("http://www.w3.org/2000/svg");
    expect(doc.documentElement.getAttribute("role")).toBe("img");
    expect(doc.documentElement.getAttribute("aria-label")).toBe(put.title);
    expect(doc.documentElement.querySelector(":scope > title")!.textContent).toBe(put.title);
  });

  it("draws the last step with the drawing the registry gives for it", () => {
    const drawing = vi.spyOn(FIGURES["hash-table"], "drawing");
    const doc = parse(renderStill(put));
    expect(drawing).toHaveBeenCalledTimes(1);
    expect(drawing).toHaveBeenCalledWith(put, put.steps.length - 1);
    const keys = Array.from(doc.getElementsByTagName("text")).map((t) => t.textContent);
    for (const key of ["alice", "bob", "carol", "dave"]) expect(keys).toContain(key);
  });

  it("puts the drawing's own picture inside the still, whatever kind drew it", () => {
    fakeDrawing();
    const doc = parse(renderStill(shortTrace));
    expect(doc.querySelectorAll("[data-marker=drawn]")).toHaveLength(1);
  });

  it("sets the caption of the last step under the drawing", () => {
    const doc = parse(renderStill(put));
    const lines = Array.from(doc.getElementsByTagName("tspan")).map((t) => t.textContent);
    expect(lines.join(" ")).toContain(put.steps.at(-1)!.caption);
  });

  it("is a card inside a 1.5px frame in the text colour", () => {
    const doc = parse(renderStill(put));
    const rects = Array.from(doc.documentElement.querySelectorAll(":scope > rect"));
    expect(rects).toHaveLength(1);
    const frame = rects[0]!;
    const width = Number(doc.documentElement.getAttribute("width"));
    const height = Number(doc.documentElement.getAttribute("height"));
    expect(frame.getAttribute("fill")).toBe(TOKENS.card);
    expect(frame.getAttribute("stroke")).toBe(TOKENS.text);
    expect(frame.getAttribute("stroke-width")).toBe("1.5");
    // The frame's stroke is centred on its edge, so it sits 0.75 in to keep all of it on the card.
    expect(frame.getAttribute("x")).toBe("0.75");
    expect(frame.getAttribute("y")).toBe("0.75");
    expect(Number(frame.getAttribute("width"))).toBe(width - 1.5);
    expect(Number(frame.getAttribute("height"))).toBe(height - 1.5);
  });

  it("sets the title and the caption in the serif stack, and the caption at 17.5px", () => {
    const doc = parse(renderStill(put));
    const [title, caption, note] = blocks(doc);
    expect(title!.getAttribute("font-family")).toBe(FONT.serif);
    expect(title!.getAttribute("font-size")).toBe("22");
    expect(title!.getAttribute("font-weight")).toBe("600");
    expect(textOf(title!)).toBe(put.title);
    expect(caption!.getAttribute("font-family")).toBe(FONT.serif);
    expect(caption!.getAttribute("font-size")).toBe("17.5");
    expect(caption!.getAttribute("font-weight")).toBe("400");
    expect(note!.getAttribute("font-family")).toBe(FONT.serif);
    expect(note!.getAttribute("font-size")).toBe("13");
  });

  it("ends with the note that the interactive figure is on the site", () => {
    const doc = parse(renderStill(put));
    const all = blocks(doc);
    expect(all.length).toBe(3);
    expect(textOf(all.at(-1)!)).toBe("Step through this figure at wrightm.github.io");
  });

  it("escapes text from the trace into well-formed XML", () => {
    const svg = renderStill(awkwardTrace);
    expect(svg).toContain("a&lt;b&amp;");
    const doc = parse(svg);
    const texts = Array.from(doc.getElementsByTagName("text")).map((t) => t.textContent);
    expect(texts).toContain(awkward);
    expect(doc.documentElement.querySelector(":scope > title")!.textContent).toBe("Keys & <markup>");
    expect(doc.getElementsByTagName("script")).toHaveLength(0);
  });

  it("wraps a caption on whitespace, so a newline in it becomes a space in the still", () => {
    const doc = parse(renderStill(awkwardTrace));
    const lines = Array.from(doc.getElementsByTagName("tspan")).map((t) => t.textContent);
    expect(lines.join(" ")).toContain(`put(${awkward}) lands in bucket 0 & stays.`);
    expect(lines.some((line) => line!.includes("\n"))).toBe(false);
  });

  it("is deterministic", () => {
    expect(renderStill(put)).toBe(renderStill(loadTrace("hash-table/put", FIXTURE_GUIDES)));
  });

  it("gives the same still for the same trace in either order of the calls", () => {
    const highBits = loadTrace("hash-table/high-bits", FIXTURE_GUIDES);
    const first = renderStill(highBits);
    renderStill(put);
    expect(renderStill(highBits)).toBe(first);
  });

  it("is as wide as the drawing and the margins, and as high as everything stacked", () => {
    fakeDrawing();
    const doc = parse(renderStill(shortTrace));
    // 548 wide: the drawing's 500 and a 24 margin each side.
    // 258 high: the title's 30.8 (one line of 22 at 1.4) and 12 below it, the drawing's 100 and 14
    // below it, the caption's 24.5 (one line of 17.5) and 10 below it, the note's 18.2, and the
    // margins, 252 and a half rounded up.
    expect(doc.documentElement.getAttribute("width")).toBe("548");
    expect(doc.documentElement.getAttribute("height")).toBe("258");
    expect(doc.documentElement.getAttribute("viewBox")).toBe("0 0 548 258");
  });

  it("is never narrower than 320 inside its margins, and centres a narrower drawing", () => {
    vi.spyOn(FIGURES["hash-table"], "drawing").mockReturnValue(createElement("svg", { viewBox: "0 0 100 100" }));
    const doc = parse(renderStill(shortTrace));
    expect(doc.documentElement.getAttribute("width")).toBe("368");
    const wrapper = doc.documentElement.querySelector(":scope > g > svg")!;
    expect(wrapper.getAttribute("width")).toBe("100");
    expect(wrapper.getAttribute("height")).toBe("100");
    expect(wrapper.getAttribute("x")).toBe("110");
  });

  it("places the drawing under the title and the caption under the drawing", () => {
    fakeDrawing();
    const doc = parse(renderStill(shortTrace));
    const wrapper = doc.documentElement.querySelector(":scope > g > svg")!;
    expect(wrapper.getAttribute("x")).toBe("0");
    expect(wrapper.getAttribute("y")).toBe("42.8");
    const [title, caption, note] = blocks(doc);
    expect(title!.getAttribute("y")).toBe("0");
    expect(caption!.getAttribute("y")).toBe("156.8");
    expect(note!.getAttribute("y")).toBe("191.3");
  });

  it("wraps a long title and caption to the width of the drawing", () => {
    fakeDrawing();
    const long = "word ".repeat(40).trim();
    const doc = parse(renderStill({ ...shortTrace, title: long, steps: [{ ...shortTrace.steps[0]!, caption: long }] }));
    const lines = (text: Element) => Array.from(text.querySelectorAll("tspan"), (t) => t.textContent!.length);
    const [title, caption] = blocks(doc);
    // 500 wide at 0.55 of a font size per character: 41 characters of 22px, 51 of 17.5px.
    expect(Math.max(...lines(title!))).toBeLessThanOrEqual(41);
    expect(Math.max(...lines(title!))).toBeGreaterThan(36);
    expect(Math.max(...lines(caption!))).toBeLessThanOrEqual(51);
    expect(Math.max(...lines(caption!))).toBeGreaterThan(46);
  });

  it("draws a trace of another kind with that kind's own drawing", () => {
    const drawing = vi.fn(() => createElement("svg", { viewBox: "0 0 100 50", "data-marker": "probe" }));
    expect(Object.keys(FIGURES)).not.toContain(PROBE_KIND);
    Object.assign(FIGURES, { [PROBE_KIND]: { ...FIGURES["hash-table"], drawing } });
    try {
      const probe = { ...shortTrace, kind: PROBE_KIND } as unknown as Trace;
      const svg = renderStill(probe);
      expect(drawing).toHaveBeenCalledWith(probe, 0);
      expect(svg).toContain('data-marker="probe"');
    } finally {
      delete (FIGURES as Record<string, unknown>)[PROBE_KIND];
    }
  });

  it("measures the drawing from its viewBox, and says so when it has none", () => {
    vi.spyOn(FIGURES["hash-table"], "drawing").mockReturnValue(createElement("svg"));
    expect(() => renderStill(shortTrace)).toThrow("test/awkward: the drawing has no viewBox to measure it by");
  });

  it("refuses a trace with no steps", () => {
    expect(() => renderStill({ ...awkwardTrace, steps: [] })).toThrow("test/awkward: a still needs at least one step");
  });

  // The still is what a reader without JavaScript sees and what a link preview may show, so its
  // text meets the page's contrast rules, and every colour is one of the notebook's.
  it("sets every text of its own in a notebook colour that reads on the card", () => {
    const doc = parse(renderStill(put));
    const fills = blocks(doc).map((text) => text.getAttribute("fill")!);
    expect(fills).toEqual([TOKENS.text, TOKENS.text, TOKENS.muted]);
    for (const fill of fills) expect(contrast(fill, TOKENS.card), fill).toBeGreaterThanOrEqual(4.5);
  });

  it("uses no colour outside the notebook's tokens, terms and heat bands", () => {
    const allowed = new Set<string>([
      ...Object.values(TOKENS),
      ...TERMS.flatMap((t) => [t.text, t.tint]),
      ...NOTEBOOK.heat,
    ]);
    for (const trace of [put, loadTrace("hash-table/high-bits", FIXTURE_GUIDES), loadTrace("hash-table/resize", FIXTURE_GUIDES)]) {
      const colours = renderStill(trace).match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
      expect(colours.length).toBeGreaterThan(0);
      expect(colours.filter((c) => !allowed.has(c))).toEqual([]);
    }
  });

  it("carries no animation: no Motion style, no id", () => {
    const svg = renderStill(put);
    expect(svg).not.toMatch(/style="[^"]*transform/);
    expect(svg).not.toMatch(/\sid="/);
  });
});

describe("chunks", () => {
  it.each<[string, number, string[]]>([
    ["abc", 3, ["abc"]],
    ["ab", 3, ["ab"]],
    ["abcd", 3, ["abc", "d"]],
    ["abcdef", 3, ["abc", "def"]],
    ["abcdefg", 3, ["abc", "def", "g"]],
    ["a", 1, ["a"]],
    ["😀😀😀😀", 3, ["😀😀😀", "😀"]],
    ["", 3, []],
  ])("cuts %j into pieces of at most %i characters", (text, size, pieces) => {
    expect(chunks(text, size)).toEqual(pieces);
  });
});

describe("wrap", () => {
  it.each<[string, number, string[]]>([
    ["", 5, []],
    ["  \n ", 5, []],
    [" a  b ", 5, ["a b"]],
    ["one two three", 7, ["one two", "three"]],
    ["one two", 7, ["one two"]],
    ["ab cd", 4, ["ab", "cd"]],
    ["abcdefgh", 3, ["abc", "def", "gh"]],
    ["abcdef", 3, ["abc", "def"]],
    ["ab abcdefg x", 3, ["ab", "abc", "def", "g x"]],
    ["😀😀😀😀", 3, ["😀😀😀", "😀"]],
    // A word exactly max long: first, after a line, last, and between two others.
    ["abc", 3, ["abc"]],
    ["abc de", 3, ["abc", "de"]],
    ["a abc", 3, ["a", "abc"]],
    ["a b abc", 3, ["a b", "abc"]],
    ["abc abc", 3, ["abc", "abc"]],
    ["a abc b", 3, ["a", "abc", "b"]],
    ["abcdef abcdef", 6, ["abcdef", "abcdef"]],
    // A word of max + 1 and of twice max, alone and after a line, with the rest joined by what follows.
    ["abcd", 3, ["abc", "d"]],
    ["abcd e", 3, ["abc", "d e"]],
    ["a abcd b", 3, ["a", "abc", "d b"]],
    ["a abcdef", 3, ["a", "abc", "def"]],
    ["a abcdef b", 3, ["a", "abc", "def", "b"]],
  ])("cuts %j into lines of %i", (text, max, lines) => {
    expect(wrap(text, max)).toEqual(lines);
  });
});
