// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, expectTypeOf, it } from "vitest";
import { HashTablePlayer } from "../../components/HashTablePlayer";
import { layoutTrace, slimState } from "../render/hash-table/layout";
import type { HashTableTrace, Trace } from "../trace/types";
import { loadTrace } from "./load";
import { FIGURES } from "./registry";

const put = loadTrace("hash-map/put") as HashTableTrace;
const highBits = loadTrace("hash-map/high-bits") as HashTableTrace;
const kind = FIGURES["hash-table"];

function svgOf(trace: HashTableTrace, step: number) {
  const doc = new DOMParser().parseFromString(renderToStaticMarkup(kind.drawing(trace, step)), "image/svg+xml");
  return doc.documentElement;
}

describe("FIGURES", () => {
  it("has an entry for every kind of trace, and no other", () => {
    expectTypeOf<keyof typeof FIGURES>().toEqualTypeOf<Trace["kind"]>();
    expect(Object.keys(FIGURES)).toEqual(["hash-table"]);
  });

  it("plays a hash table with the hash table player", () => {
    expect(kind.Player).toBe(HashTablePlayer);
  });
});

describe("the hash table's prepare", () => {
  it("keeps the layout, each caption and each step's line, as a key into the excerpts", () => {
    const data = kind.prepare(put) as { layout: string; steps: { caption: string; excerpt: string | null }[] };
    expect(data.layout).toBe("chains");
    expect(data.steps.map((s) => s.caption)).toEqual(put.steps.map((s) => s.caption));
    expect(data.steps.map((s) => s.excerpt)).toEqual(
      put.steps.map((s) => (s.source === null ? null : `${s.source.file}:${s.source.line}`)),
    );
  });

  it("ships each state slimmed for its layout: no values or hashes, and for the grid only counts", () => {
    for (const trace of [put, highBits]) {
      const data = kind.prepare(trace) as { steps: { state: unknown }[] };
      expect(data.steps.map((s) => s.state)).toEqual(trace.steps.map((s) => slimState(s.state, trace.layout)));
    }
    expect(JSON.stringify(kind.prepare(put))).not.toMatch(/"value"|"hash"/);
    expect(JSON.stringify(kind.prepare(highBits))).not.toMatch(/"buckets"/);
  });

  it("marks a step with no line of code with null", () => {
    const data = kind.prepare(highBits) as { steps: { excerpt: string | null }[] };
    expect(data.steps.map((s) => s.excerpt)).toContain(null);
  });
});

describe("the hash table's drawing", () => {
  it("draws one step in place, with no Motion, named by the trace's title", () => {
    const svg = svgOf(put, 1);
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.getAttribute("aria-label")).toBe("Five puts into an eight-bucket table");
    const groups = Array.from(svg.querySelectorAll(":scope > g"));
    expect(groups.length).toBeGreaterThan(0);
    expect(groups.every((g) => /^translate\(/.test(g.getAttribute("transform") ?? ""))).toBe(true);
    expect(svg.querySelector("[style*='transform']")).toBeNull();
  });

  it("draws the step it is asked for, in the frame of the whole trace", () => {
    const scenes = layoutTrace(
      put.steps.map((s) => slimState(s.state, "chains")),
      "chains",
    );
    const first = svgOf(put, 0);
    const last = svgOf(put, 12);
    expect(first.textContent).not.toContain("carol");
    expect(last.textContent).toContain("carol");
    expect(last.querySelectorAll(":scope > g")).toHaveLength(scenes[12]!.items.length);
    expect(first.getAttribute("viewBox")).toBe(last.getAttribute("viewBox"));
  });

  it("draws the grid layout for a grid trace", () => {
    expect(svgOf(highBits, 0).textContent).toContain("longest");
    expect(svgOf(put, 0).textContent).not.toContain("longest");
  });
});
