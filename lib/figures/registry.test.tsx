// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, expectTypeOf, it } from "vitest";
import { HashTablePlayer } from "../../components/HashTablePlayer";
import { layoutTrace, slimState } from "../render/hash-table/layout";
import type { HashTableTrace, Trace } from "../trace/types";
import { loadTrace } from "./load";
import { entryFor, type FigureKind, FIGURES, figureOf, type Registry } from "./registry";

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

// A union of two kinds that exist only in this file, so the lookup is tried on more than the one
// kind the site has today. If it were tied to the hash table again, these would fail.
type Dots = { kind: "dots"; dots: number };
type Word = { kind: "word"; word: string };

function twoKinds(): Registry<Dots | Word> {
  return {
    dots: { prepare: (trace) => trace.dots, Player: () => null, drawing: () => createElement("svg", { "data-kind": "dots" }) },
    word: { prepare: (trace) => trace.word, Player: () => null, drawing: () => createElement("svg", { "data-kind": "word" }) },
  };
}

describe("entryFor", () => {
  it("finds the entry of the trace's own kind, in a registry of two kinds", () => {
    const figures = twoKinds();
    const word: Dots | Word = { kind: "word", word: "hello" };
    const dots: Dots | Word = { kind: "dots", dots: 3 };
    expect(entryFor(figures, word)).toBe(figures.word);
    expect(entryFor(figures, dots)).toBe(figures.dots);
    expect(entryFor(figures, word).prepare(word)).toBe("hello");
  });

  it("types the entry for the whole union, or for one kind when it is named", () => {
    expectTypeOf(entryFor<Dots | Word>).returns.toEqualTypeOf<FigureKind<Dots | Word>>();
    expectTypeOf(entryFor<Dots | Word, "word">).returns.toEqualTypeOf<FigureKind<Word>>();
  });
});

describe("figureOf", () => {
  it("looks the trace's kind up in FIGURES", () => {
    expect(figureOf(loadTrace("hash-map/put"))).toBe(FIGURES["hash-table"]);
  });

  // The probe kind has a space in it, so no real kind can share its name and be overwritten, then
  // deleted, by this test.
  it("finds a kind other than the hash table, so nothing ties the lookup to it", () => {
    const probeKind = "probe kind, registry.test only";
    expect(Object.keys(FIGURES)).not.toContain(probeKind);
    const probe = { ...FIGURES["hash-table"] };
    Object.assign(FIGURES, { [probeKind]: probe });
    try {
      expect(figureOf({ ...loadTrace("hash-map/put"), kind: probeKind } as unknown as Trace)).toBe(probe);
    } finally {
      delete (FIGURES as Record<string, unknown>)[probeKind];
    }
  });
});
