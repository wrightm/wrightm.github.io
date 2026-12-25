// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FIXTURE_GUIDES, loadTrace } from "../lib/figures/load";
import { layoutTrace, slimState } from "../lib/render/hash-table/layout";
import type { HashTableTrace } from "../lib/trace/types";
import { NOTEBOOK } from "../lib/render/hash-table/palette";
import { FONT, TOKENS } from "../lib/tokens";
import { FACES } from "./fonts";
import { timeline } from "./interpolate";
import { StepCard, TitleCard, TraceVideo } from "./TraceVideo";

// Remotion supplies the frame number while it renders; here each test sets it.
const frame = vi.hoisted(() => ({ now: 0 }));
// The font loader needs Remotion's browser; here it only records what it is asked for.
const fonts = vi.hoisted(() => {
  const asked: unknown[] = [];
  return { asked, loadFont: async (options: unknown) => void asked.push(options) };
});
vi.mock("@remotion/fonts", () => fonts);
vi.mock("remotion", async (real) => ({ ...(await real<typeof import("remotion")>()), useCurrentFrame: () => frame.now }));

afterEach(cleanup);

// A quote, a backslash, markup characters, a newline and a non-ASCII letter.
const awkward = 'a"b\\c<&\nü';

const trace: HashTableTrace = {
  version: 1,
  id: "test/awkward",
  title: `Title ${awkward}`,
  kind: "hash-table",
  layout: "chains",
  steps: [
    {
      caption: `Caption ${awkward}`,
      source: null,
      state: {
        capacity: 2,
        size: 1,
        threshold: 1,
        buckets: [[{ id: "k:x", key: awkward, value: "v", hash: "0x0" }], []],
        focus: null,
        pipeline: null,
      },
    },
  ],
};

function parse(markup: string): Document {
  return new DOMParser().parseFromString(markup, "text/html");
}

/** The innermost div whose text is exactly `text`. */
function divHolding(doc: Document, text: string): HTMLElement | undefined {
  return Array.from(doc.querySelectorAll("div")).findLast((d) => d.textContent === text);
}

describe("TraceVideo text", () => {
  it("the title card escapes the title and keeps its newline", () => {
    const markup = renderToStaticMarkup(<TitleCard trace={trace} />);
    expect(markup).toContain("a&quot;b\\c&lt;&amp;\nü");
    const title = divHolding(parse(markup), trace.title);
    expect(title, "an element holding exactly the title").toBeDefined();
    expect(title!.style.whiteSpace).toBe("pre-wrap");
  });

  it("a step card escapes the caption and the key and keeps the caption's newline", () => {
    const scene = layoutTrace([slimState(trace.steps[0]!.state, "chains")], "chains")[0]!;
    const markup = renderToStaticMarkup(<StepCard trace={trace} index={0} scene={scene} />);
    expect(markup).not.toContain("<&");
    const doc = parse(markup);
    const caption = divHolding(doc, trace.steps[0]!.caption);
    expect(caption, "an element holding exactly the caption").toBeDefined();
    expect(caption!.style.whiteSpace).toBe("pre-wrap");
    const texts = Array.from(doc.querySelectorAll("text")).map((t) => t.textContent);
    expect(texts).toContain(awkward);
  });
});

// A hash table trace, whatever kinds the union gains.
const put = loadTrace("hash-table/put", FIXTURE_GUIDES) as HashTableTrace;

/** The video at frame `at`, parsed. */
function videoAt(at: number, props: { trace: HashTableTrace; page?: string } = { trace: put, page: "hash-map" }) {
  frame.now = at;
  return parse(renderToStaticMarkup(<TraceVideo {...props} />));
}

/** The opacity of every item the drawing places, in order; a fully shown item carries none. */
const opacities = (doc: Document) => Array.from(doc.querySelectorAll("svg > g"), (g) => g.getAttribute("opacity") ?? "1");

describe("TraceVideo fonts", () => {
  it("loads the site's faces when the composition loads, so no frame falls back to a system font", () => {
    expect(fonts.asked).toEqual(
      FACES.map((face) => ({ ...face, style: "normal", format: "woff2" })),
    );
  });
});

describe("TraceVideo frames", () => {
  const tl = timeline(put);
  const [first, second] = tl.steps;

  it("opens on the title card, on the notebook's background, in its serif face", () => {
    const doc = videoAt(0);
    const root = doc.body.firstElementChild as HTMLElement;
    expect(root.style.backgroundColor).toBe("rgb(246, 248, 248)");
    expect(TOKENS.bg).toBe("#f6f8f8");
    expect(root.getAttribute("style")).toContain(`font-family:${FONT.serif}`);
    expect(doc.body.textContent).toBe(`${put.title}13 steps recorded from a hash map written in Java`);
    expect(videoAt(tl.title - 1).body.textContent).toBe(doc.body.textContent);
  });

  it("names one step in the singular and an empty trace as having none", () => {
    const one = { ...put, steps: put.steps.slice(0, 1) };
    expect(videoAt(0, { trace: one }).body.textContent).toBe(`${put.title}1 step recorded from a hash map written in Java`);
    expect(videoAt(0, { trace: { ...put, steps: [] } }).body.textContent).toBe(`${put.title}No steps recorded`);
  });

  it("draws the first step in place from its first frame, with no fading", () => {
    const doc = videoAt(first!.start);
    expect(doc.body.textContent).toContain("Step 1 of 13");
    expect(opacities(doc).length).toBeGreaterThan(0);
    expect(opacities(doc).every((o) => o === "1")).toBe(true);
    // The drawing is the notebook's, not another palette's.
    expect(doc.querySelector(`[stroke="${NOTEBOOK.bucketStroke}"]`)).not.toBeNull();
  });

  it("eases the next step in: a new item fades in, sized for the new step", () => {
    // 3 frames into a 15-frame move is t = 0.2, eased to 0.2 * 0.2 * (3 - 0.4) = 0.104.
    const moving = videoAt(second!.start + 3);
    const settled = videoAt(second!.start + tl.transition);
    expect(moving.body.textContent).toContain("Step 2 of 13");
    expect(opacities(moving).map(Number).some((o) => Math.abs(o - 0.104) < 1e-9)).toBe(true);
    expect(moving.querySelector("svg")!.getAttribute("viewBox")).toBe(settled.querySelector("svg")!.getAttribute("viewBox"));
    expect(opacities(settled).every((o) => o === "1")).toBe(true);
    // The drawing is the notebook's, not another palette's: the node being put is drawn in its green.
    expect(settled.querySelector(`[stroke="${NOTEBOOK.newStroke}"]`)).not.toBeNull();
  });

  it("eases an item that the next step lacks out", () => {
    // The put trace read backwards: the node in step 2 is gone from step 3.
    const reversed = { ...put, steps: [put.steps[1]!, put.steps[0]!] };
    const start = timeline(reversed).steps[1]!.start;
    const shown = opacities(videoAt(start + 3, { trace: reversed })).map(Number);
    expect(shown.some((o) => Math.abs(o - 0.896) < 1e-9)).toBe(true);
  });

  it("ends on a card giving the article's address on the site, or the site alone without a page", () => {
    // The video's root holds the card, and the card's last line is the address.
    const address = (doc: Document) => doc.body.firstElementChild!.firstElementChild!.lastElementChild!.textContent;
    expect(address(videoAt(tl.end))).toBe("wrightm.github.io/guides/hash-map/");
    expect(videoAt(tl.total - 1).body.textContent).toContain("The article, code and tests, with this animation to step through:");
    expect(address(videoAt(tl.end, { trace: put }))).toBe("wrightm.github.io");
  });
});

// The frame's design, as the comment at the top of TraceVideo.tsx sets it out: nothing within 64px
// of an edge, cards centred, captions 38px stacked in one grid cell, the counter under them.
describe("TraceVideo layout", () => {
  const FILL = "position:absolute;top:0;left:0;right:0;bottom:0;width:100%;height:100%;display:flex;flex-direction:column;";
  const state = { capacity: 1, size: 0, threshold: 0, buckets: [[]], focus: null, pipeline: null };
  const two: HashTableTrace = {
    ...trace,
    title: "T",
    steps: [
      { caption: "c1", source: null, state },
      { caption: "c2", source: null, state },
    ],
  };
  const styles = (markup: string) => Array.from(parse(markup).querySelectorAll("[style]"), (e) => e.getAttribute("style"));

  it("centres the title card's title and step count", () => {
    expect(styles(renderToStaticMarkup(<TitleCard trace={two} />))).toEqual([
      `${FILL}padding:64px;justify-content:center;align-items:center;text-align:center;gap:40px;color:${TOKENS.text}`,
      "font-size:68px;font-weight:600;line-height:1.2;text-wrap:balance;white-space:pre-wrap",
      `font-size:40px;line-height:1.35;color:${TOKENS.muted}`,
    ]);
  });

  it("fills a step card with the drawing above every caption, showing only this step's", () => {
    const scene = { width: 344, height: 112, items: [] };
    const markup = renderToStaticMarkup(<StepCard trace={two} index={1} scene={scene} />);
    expect(parse(markup).querySelector("svg")!.getAttribute("viewBox")).toBe("-8 -8 360 128");
    expect(parse(markup).querySelector("svg")!.getAttribute("font-family")).toBe(NOTEBOOK.font);
    expect(styles(markup)).toEqual([
      `${FILL}padding:64px;gap:28px;color:${TOKENS.text}`,
      "flex:1;min-height:0;width:100%",
      "display:grid;font-size:38px;line-height:1.3;overflow-wrap:anywhere",
      "grid-area:1 / 1;visibility:hidden;white-space:pre-wrap",
      "grid-area:1 / 1;visibility:visible;white-space:pre-wrap",
      `font-family:${FONT.sans};font-size:30px;color:${TOKENS.accent};text-align:right;margin-top:-14px`,
    ]);
  });

  it("centres the end card's lines, the address in the accent colour", () => {
    frame.now = timeline(two).end;
    const markup = renderToStaticMarkup(<TraceVideo trace={two} />);
    expect(styles(markup).slice(1)).toEqual([
      `${FILL}padding:64px;justify-content:center;align-items:center;text-align:center;gap:40px;color:${TOKENS.text}`,
      "font-size:44px;line-height:1.35",
      `font-size:46px;font-weight:600;line-height:1.35;color:${TOKENS.accent}`,
    ]);
  });

  it("draws each item in place, with no Motion, since Remotion sets every frame itself", () => {
    frame.now = timeline(put).steps[0]!.start;
    const groups = Array.from(videoAt(frame.now).querySelectorAll("svg > g"));
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) expect(g.getAttribute("transform")).toMatch(/^translate\(/);
  });

  it("times and lays out a new trace when the trace changes", () => {
    frame.now = timeline(two).steps[1]!.start + 20;
    const { container, rerender } = render(<TraceVideo trace={two} />);
    expect(container.textContent).toContain("Step 2 of 2");
    const three = { ...two, steps: [...two.steps, { caption: "c3", source: null, state: put.steps[0]!.state }] };
    rerender(<TraceVideo trace={three} />);
    expect(container.textContent).toContain("Step 2 of 3");
    frame.now = timeline(three).steps[2]!.start + 20;
    rerender(<TraceVideo trace={{ ...three }} />);
    expect(container.querySelectorAll("svg > g").length).toBeGreaterThan(
      layoutTrace([slimState(state, "chains")], "chains")[0]!.items.length,
    );
  });
});
