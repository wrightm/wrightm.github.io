import { describe, expect, expectTypeOf, it } from "vitest";
import type { HashTableTrace, Trace, TraceOf } from "./types";
import { PROBE_KIND } from "../../test/figures";
import { ofKind, validateTrace } from "./validate";

// A small valid trace, written here so each test can break it in its own way. Untyped for the
// same reason. A case that reads a committed trace instead works under mutation as well, since
// the mutation sandbox copies fixtures/ (stryker.config.mjs says why).
const load = (): any => ({
  version: 1,
  id: "put",
  title: "Put two keys",
  kind: "hash-table",
  layout: "chains",
  steps: [
    {
      caption: "Hash the key",
      source: { file: "HashMap.java", line: 10 },
      state: {
        capacity: 2,
        size: 0,
        threshold: 1,
        buckets: [[], []],
        focus: { bucket: 1, node: null },
        pipeline: { key: "a", hashCode: "97", spread: "97", index: 1 },
      },
    },
    {
      caption: "Store it",
      source: null,
      state: {
        capacity: 2,
        size: 1,
        threshold: 1,
        buckets: [[], [{ id: "k:a", key: "a", value: "1", hash: "97" }]],
        focus: null,
        pipeline: null,
      },
    },
  ],
});

describe("validateTrace", () => {
  it("returns the trace, field for field, and nothing more", () => {
    const json = load();
    const extra = { ...json, extra: true, steps: json.steps.map((s: object) => ({ ...s, extra: true })) };
    expect(validateTrace(extra, "put.trace.json")).toEqual(json);
  });

  it("rejects a trace with no steps", () => {
    expect(() => validateTrace({ ...load(), steps: [] }, "empty.trace.json")).toThrow(
      new Error("empty.trace.json: a trace needs at least one step"),
    );
  });

  it.each<[string, unknown]>([
    ["a string", "x"],
    ["a number", 3],
    ["undefined", undefined],
    ["an array", [{ file: "a", line: 1 }]],
    ["an object without a line", { file: "a" }],
  ])("rejects a step whose source is %s, naming the step", (_label, bad) => {
    const t = load();
    t.steps[1].source = bad;
    expect(() => validateTrace(t, "s.trace.json")).toThrow(/^s\.trace\.json: steps\[1\]\.source/);
  });

  it("types a hash-table trace as the one member of the Trace union", () => {
    expectTypeOf<TraceOf<"hash-table">>().toEqualTypeOf<HashTableTrace>();
    expectTypeOf<Trace>().toEqualTypeOf<HashTableTrace>();
    expectTypeOf(validateTrace).returns.toEqualTypeOf<Trace>();
  });

  it("accepts the grid layout", () => {
    expect(ofKind(validateTrace({ ...load(), layout: "grid" }, "g.trace.json"), "hash-table", "g.trace.json").layout).toBe("grid");
  });

  it("accepts a focus on a node", () => {
    const t = load();
    t.steps[1].state.focus = { bucket: 1, node: "k:a" };
    expect(ofKind(validateTrace(t, "f.trace.json"), "hash-table", "f.trace.json").steps[1]!.state.focus).toEqual({ bucket: 1, node: "k:a" });
  });

  // Each case breaks one thing in the fixture; the message names the file and what is wrong.
  it.each<[string, (t: any) => unknown]>([
    ["trace must be an object", () => null],
    ["trace must be an object", () => [1]],
    ["trace must be an object", () => "trace"],
    ["version must be 1, found 2", (t) => ({ ...t, version: 2 })],
    ["version must be 1, found undefined", (t) => ({ ...t, version: undefined })],
    [`unknown kind ${JSON.stringify(PROBE_KIND)}`, (t) => ({ ...t, kind: PROBE_KIND })],
    ['unknown layout "ring"', (t) => ({ ...t, layout: "ring" })],
    ["steps must be an array", (t) => ({ ...t, steps: {} })],
    ["trace.id must be a string", (t) => ({ ...t, id: 1 })],
    ["trace.title must be a string", (t) => ({ ...t, title: null })],
    ["steps[1] must be an object", (t) => ({ ...t, steps: [t.steps[0], null] })],
    ["steps[0].source is missing", (t) => (delete t.steps[0].source, t)],
    ["steps[1].state is missing", (t) => (delete t.steps[1].state, t)],
    ["steps[0].caption must be a string", (t) => ((t.steps[0].caption = 1), t)],
    ["steps[0].source must be an object", (t) => ((t.steps[0].source = "x"), t)],
    ["steps[0].source.file must be a string", (t) => ((t.steps[0].source.file = 1), t)],
    ["steps[0].source.line must be an integer", (t) => ((t.steps[0].source.line = 1.5), t)],
    ["steps[0].state must be an object", (t) => ((t.steps[0].state = []), t)],
    ["steps[0].state.buckets must be an array", (t) => ((t.steps[0].state.buckets = {}), t)],
    ["steps[1].state.buckets[1] must be an array", (t) => ((t.steps[1].state.buckets[1] = null), t)],
    ["steps[1].state.buckets[1][0] must be an object", (t) => ((t.steps[1].state.buckets[1][0] = 1), t)],
    ["steps[1].state.buckets[1][0].id must be a string", (t) => (delete t.steps[1].state.buckets[1][0].id, t)],
    ["steps[1].state.buckets[1][0].key must be a string", (t) => (delete t.steps[1].state.buckets[1][0].key, t)],
    ["steps[1].state.buckets[1][0].value must be a string", (t) => (delete t.steps[1].state.buckets[1][0].value, t)],
    ["steps[1].state.buckets[1][0].hash must be a string", (t) => (delete t.steps[1].state.buckets[1][0].hash, t)],
    ["steps[0].state.focus is missing", (t) => (delete t.steps[0].state.focus, t)],
    ["steps[0].state.pipeline is missing", (t) => (delete t.steps[0].state.pipeline, t)],
    ["steps[0].state.capacity must be an integer", (t) => (delete t.steps[0].state.capacity, t)],
    ["steps[0].state.size must be an integer", (t) => ((t.steps[0].state.size = "0"), t)],
    ["steps[0].state.threshold must be an integer", (t) => (delete t.steps[0].state.threshold, t)],
    ["steps[0].state.focus must be an object", (t) => ((t.steps[0].state.focus = 1), t)],
    ["steps[0].state.focus.node must be a string or null", (t) => ((t.steps[0].state.focus.node = 1), t)],
    ["steps[0].state.focus.bucket must be an integer", (t) => (delete t.steps[0].state.focus.bucket, t)],
    ["steps[0].state.pipeline must be an object", (t) => ((t.steps[0].state.pipeline = true), t)],
    ["steps[0].state.pipeline.key must be a string", (t) => (delete t.steps[0].state.pipeline.key, t)],
    ["steps[0].state.pipeline.hashCode must be a string", (t) => (delete t.steps[0].state.pipeline.hashCode, t)],
    ["steps[0].state.pipeline.spread must be a string", (t) => (delete t.steps[0].state.pipeline.spread, t)],
    ["steps[0].state.pipeline.index must be an integer", (t) => (delete t.steps[0].state.pipeline.index, t)],
  ])("rejects a trace where %s", (message, breakIt) => {
    expect(() => validateTrace(breakIt(load()), "t.trace.json")).toThrow(new Error(`t.trace.json: ${message}`));
  });

  it("passes on, unchanged, an error that is not about the trace's shape", () => {
    const failure = new RangeError("read failed");
    const trace = {
      ...load(),
      get steps(): never {
        throw failure;
      },
    };
    expect(() => validateTrace(trace, "t.trace.json")).toThrow(failure);
  });
});

describe("ofKind", () => {
  it("returns the trace itself when it is of the kind named, typed as that kind", () => {
    const trace = validateTrace(load(), "p.trace.json");
    expect(ofKind(trace, "hash-table", "p.trace.json")).toBe(trace);
    expectTypeOf(ofKind<"hash-table">).returns.toEqualTypeOf<HashTableTrace>();
  });

  it("refuses a trace of another kind, naming the file and both kinds", () => {
    // The site has one kind; the cast stands in for a second.
    const other = { ...validateTrace(load(), "p.trace.json"), kind: PROBE_KIND } as unknown as Trace;
    expect(() => ofKind(other, "hash-table", "p.trace.json")).toThrow(
      new Error(`p.trace.json: a ${JSON.stringify(PROBE_KIND)} trace, where only a "hash-table" trace will do`),
    );
  });
});
