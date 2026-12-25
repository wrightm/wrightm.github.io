import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COMMITTED_FIGURES } from "../../test/figures";
import { tempDir, writeFiles } from "../../test/temp";
import type { Step, Trace } from "../trace/types";
import { ofKind } from "../trace/validate";
import {
  CONTENT,
  excerptsOf,
  FIGURE_ROOTS,
  figureIds,
  figureRoots,
  FIXTURE_GUIDES,
  listFigures,
  loadTrace,
  stillPath,
  tracePath,
} from "./load";

const SITE = path.resolve(import.meta.dirname, "..", "..");
const ID = "hash-map/put";
// The kit's copy of the hash map's put, so the tests of a root of their own read no real guide.
const putJson = fs.readFileSync(path.join(SITE, "fixtures/content/guides/hash-table/animations/put.trace.json"), "utf8");
const twenty = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join("\n");

/** A content/guides folder of its own, holding one guide, "g", with a trace "g/t" and three sources. */
function guides(files: Record<string, string> = {}) {
  const root = tempDir("figures");
  writeFiles(root, {
    "g/animations/t.trace.json": putJson,
    "g/sources/Twenty.java": twenty,
    "g/sources/Windows.java": "one\r\ntwo\r\nthree\r\n",
    ...files,
  });
  return root;
}

const state: Step["state"] = { capacity: 2, size: 0, threshold: 1, buckets: [[], []], focus: null, pipeline: null };
const at = (file: string, line: number): Step => ({ caption: `${file}:${line}`, source: { file, line }, state });
const traceOf = (...steps: Step[]): Trace => ({ version: 1, id: "t", title: "T", kind: "hash-table", layout: "chains", steps });

afterEach(() => vi.restoreAllMocks());

describe("CONTENT", () => {
  it("is the site's content/guides folder, where the build runs", () => {
    expect(CONTENT).toBe(path.join(SITE, "content", "guides"));
  });
});

describe("FIXTURE_GUIDES, figureRoots and FIGURE_ROOTS", () => {
  it("put the fixture guides in fixtures/content/guides, where the build runs", () => {
    expect(FIXTURE_GUIDES).toBe(path.join(SITE, "fixtures", "content", "guides"));
  });

  it("are the content and the fixtures of a site folder, in that order", () => {
    expect(figureRoots("/s")).toEqual([path.join("/s", "content", "guides"), path.join("/s", "fixtures", "content", "guides")]);
  });

  it("are, by default, those of the folder the build runs in", () => {
    expect(FIGURE_ROOTS).toEqual([CONTENT, FIXTURE_GUIDES]);
    expect(figureRoots()).toEqual(FIGURE_ROOTS);
  });
});

describe("listFigures", () => {
  const two = (a: Record<string, string>, b: Record<string, string>) => {
    const roots = [tempDir("roots-a"), tempDir("roots-b")];
    writeFiles(roots[0]!, a);
    writeFiles(roots[1]!, b);
    return roots;
  };

  it("lists the figures of every root with the root each is in, sorted by id", () => {
    const [a, b] = two({ "z/animations/t.trace.json": "{}", "a/animations/t.trace.json": "{}" }, { "m/animations/t.trace.json": "{}" });
    expect(listFigures([a!, b!])).toEqual([
      { id: "a/t", root: a },
      { id: "m/t", root: b },
      { id: "z/t", root: a },
    ]);
  });

  it("skips a root that is not there", () => {
    const [a] = two({ "g/animations/t.trace.json": "{}" }, {});
    expect(listFigures([path.join(a!, "nope"), a!])).toEqual([{ id: "g/t", root: a }]);
  });

  it("lists nothing when no root is there, or every root is empty", () => {
    const [a, b] = two({}, {});
    expect(listFigures([path.join(a!, "nope"), path.join(b!, "nope")])).toEqual([]);
    expect(listFigures([a!, b!])).toEqual([]);
  });

  it("lists every committed figure with its root, by default", () => {
    const expected = [
      ...COMMITTED_FIGURES.site.map((id) => ({ id, root: CONTENT })),
      ...COMMITTED_FIGURES.fixtures.map((id) => ({ id, root: FIXTURE_GUIDES })),
    ].sort((a, b) => (a.id < b.id ? -1 : 1));
    expect(listFigures()).toEqual(expected);
  });

  it("fails, naming both traces, when one id is in two roots", () => {
    const [a, b] = two({ "g/animations/t.trace.json": "{}" }, { "g/animations/t.trace.json": "{}" });
    expect(() => listFigures([a!, b!])).toThrow(
      new Error(`g/t: the same figure is in two places, ${path.join(a!, "g/animations/t.trace.json")} and ${path.join(b!, "g/animations/t.trace.json")}`),
    );
  });
});

describe("tracePath and stillPath", () => {
  it("find a figure in its guide's animations folder", () => {
    expect(tracePath("hash-map/put", "/r")).toBe(path.join("/r", "hash-map", "animations", "put.trace.json"));
    expect(stillPath("hash-map/put", "/r")).toBe(path.join("/r", "hash-map", "animations", "put.svg"));
  });

  it("keep every folder of a guide nested deeper", () => {
    expect(tracePath("search/lucene/postings", "/r")).toBe(path.join("/r", "search", "lucene", "animations", "postings.trace.json"));
    expect(stillPath("search/lucene/postings", "/r")).toBe(path.join("/r", "search", "lucene", "animations", "postings.svg"));
  });

  it("look in the site's content by default", () => {
    expect(tracePath(ID)).toBe(path.join(CONTENT, "hash-map", "animations", "put.trace.json"));
    expect(stillPath(ID)).toBe(path.join(CONTENT, "hash-map", "animations", "put.svg"));
  });
});

describe("loadTrace", () => {
  it("reads from the root it is given", () => {
    const trace = ofKind(loadTrace("g/t", guides()), "hash-table", "g/t");
    expect(trace.title).toBe("Five puts into an eight-bucket table");
    expect(trace.layout).toBe("chains");
    expect(trace.steps).toHaveLength(13);
  });

  // The site has no guide until the hash map returns, so the default root holds no trace: a
  // fixture's id is looked for in content/guides, not in the fixtures.
  it("looks in the site's content by default, not in the fixtures", () => {
    expect(() => loadTrace("hash-table/put")).toThrow(new Error("hash-table/put.trace.json: no trace at hash-table/animations/put.trace.json"));
  });

  it.each([["put"], ["Hash-map/put"], [`${ID}/`], [`../${ID}`], [`x ${ID}`], [`${ID} x`]])(
    "rejects the id %j before reading anything",
    (id) => {
      const exists = vi.spyOn(fs, "existsSync");
      expect(() => loadTrace(id)).toThrow(
        new Error(`Figure: an id is folders then a name, such as "hash-map/put", found ${JSON.stringify(id)}`),
      );
      expect(exists).not.toHaveBeenCalled();
    },
  );

  it("names the missing trace and where it looked", () => {
    expect(() => loadTrace("nope/x")).toThrow(new Error("nope/x.trace.json: no trace at nope/animations/x.trace.json"));
  });

  it("names a trace that is not JSON, with the parser's reason", () => {
    const root = guides({ "g/animations/t.trace.json": "{ nope" });
    expect(() => loadTrace("g/t", root)).toThrow(/^g\/t\.trace\.json: not valid JSON \(.+\)$/);
  });

  it("names a trace that is not a valid trace", () => {
    const root = guides({ "g/animations/t.trace.json": JSON.stringify({ version: 2 }) });
    expect(() => loadTrace("g/t", root)).toThrow(new Error("g/t.trace.json: version must be 1, found 2"));
  });
});

describe("excerptsOf", () => {
  const root = guides();
  const excerpts = (...steps: Step[]) => excerptsOf(traceOf(...steps), "g/t", root);

  it("cuts three lines either side of each step's line, keyed by file and line", () => {
    expect(excerpts(at("Twenty.java", 10))).toEqual({
      "Twenty.java:10": {
        file: "Twenty.java",
        line: 10,
        start: 7,
        lines: ["line 7", "line 8", "line 9", "line 10", "line 11", "line 12", "line 13"],
      },
    });
  });

  it("stops at the start and the end of the file", () => {
    expect(excerpts(at("Twenty.java", 2), at("Twenty.java", 4), at("Twenty.java", 20))).toEqual({
      "Twenty.java:2": { file: "Twenty.java", line: 2, start: 1, lines: ["line 1", "line 2", "line 3", "line 4", "line 5"] },
      "Twenty.java:4": {
        file: "Twenty.java",
        line: 4,
        start: 1,
        lines: ["line 1", "line 2", "line 3", "line 4", "line 5", "line 6", "line 7"],
      },
      "Twenty.java:20": { file: "Twenty.java", line: 20, start: 17, lines: ["line 17", "line 18", "line 19", "line 20"] },
    });
  });

  it("reads Windows line endings and drops the final newline", () => {
    expect(excerpts(at("Windows.java", 3))["Windows.java:3"]!.lines).toEqual(["one", "two", "three"]);
  });

  it("skips steps with no line and repeats of a line already cut", () => {
    const none: Step = { caption: "none", source: null, state };
    expect(Object.keys(excerpts(none, at("Twenty.java", 5), at("Twenty.java", 5), none))).toEqual(["Twenty.java:5"]);
    expect(excerpts(none)).toEqual({});
  });

  it("reads each file once however many lines it names", () => {
    const read = vi.spyOn(fs, "readFileSync");
    excerpts(at("Twenty.java", 1), at("Twenty.java", 9), at("Windows.java", 1));
    expect(read.mock.calls.map(([file]) => path.basename(String(file)))).toEqual(["Twenty.java", "Windows.java"]);
  });

  it("names a source file that is not in the guide's sources folder", () => {
    expect(() => excerpts(at("Missing.java", 1))).toThrow(
      new Error("g/t.trace.json: source file not found: g/sources/Missing.java"),
    );
  });

  it.each([0, 21])("names line %i, outside the file, with the file's length", (line) => {
    expect(() => excerpts(at("Twenty.java", line))).toThrow(
      new Error(`g/t.trace.json: line ${line} is outside Twenty.java, which has 20 lines`),
    );
  });

  it("reads the guide's sources from the site's content by default, so a fixture's trace finds none there", () => {
    const trace = loadTrace("hash-table/put", FIXTURE_GUIDES);
    const java = fs.readFileSync(path.join(FIXTURE_GUIDES, "hash-table/sources/ChainedHashMap.java"), "utf8").split("\n");
    const found = excerptsOf(trace, "hash-table/put", FIXTURE_GUIDES);
    expect(Object.keys(found)).toEqual([
      "ChainedHashMap.java:68",
      "ChainedHashMap.java:85",
      "ChainedHashMap.java:74",
      "ChainedHashMap.java:79",
    ]);
    for (const excerpt of Object.values(found)) {
      expect(excerpt.lines).toHaveLength(7);
      expect(excerpt.start).toBe(excerpt.line - 3);
      expect(excerpt.lines).toEqual(java.slice(excerpt.start - 1, excerpt.line + 3));
    }
    expect(() => excerptsOf(trace, "hash-table/put")).toThrow(
      new Error("hash-table/put.trace.json: source file not found: hash-table/sources/ChainedHashMap.java"),
    );
  });

  // The traces and the Java file are copied from one commit, so every line a step quotes is there.
  it.each(["hash-table/put", "hash-table/resize", "hash-table/high-bits"])("finds every line %s quotes in the copied Java", (id) => {
    const trace = loadTrace(id, FIXTURE_GUIDES);
    const found = excerptsOf(trace, id, FIXTURE_GUIDES);
    for (const step of trace.steps) {
      if (step.source === null) continue;
      const excerpt = found[`${step.source.file}:${step.source.line}`]!;
      expect(excerpt.lines[excerpt.line - excerpt.start]).toBeDefined();
    }
  });
});

describe("figureIds", () => {
  // The site has no guide until the hash map returns, and a clone then has no content/guides.
  it("lists no trace in the site's content by default, which holds no guide", () => {
    expect(figureIds()).toEqual([]);
  });

  it("finds traces in nested guides, ignores every other file, and sorts the ids", () => {
    const root = tempDir("figure-ids");
    writeFiles(root, {
      "z/animations/b.trace.json": "{}",
      "z/animations/a.trace.json": "{}",
      "z/animations/a.svg": "",
      "z/animations/notes.json": "{}",
      "z/sources/Map.java": "",
      "a/b/animations/c.trace.json": "{}",
      "a/traces/d.trace.json": "{}",
      "top.trace.json": "{}",
    });
    expect(figureIds(root)).toEqual(["a/b/c", "z/a", "z/b"]);
  });

  it("sorts the ids whatever order the file system lists them in", () => {
    const root = tempDir("figure-ids-order");
    writeFiles(root, { "a/animations/z.trace.json": "{}", "a/b/animations/c.trace.json": "{}", "m/animations/x.trace.json": "{}" });
    const real = fs.readdirSync;
    vi.spyOn(fs, "readdirSync").mockImplementation(((...args: Parameters<typeof real>) =>
      (real(...args) as unknown[]).reverse()) as typeof real);
    expect(figureIds(root)).toEqual(["a/b/c", "a/z", "m/x"]);
  });

  it("fails, naming the file, on a trace whose name breaks the rule", () => {
    const root = tempDir("figure-ids-bad");
    writeFiles(root, { "g/animations/Bad_Name.trace.json": "{}" });
    expect(() => figureIds(root)).toThrow(
      new Error('g/animations/Bad_Name.trace.json: "g/Bad_Name" is not a figure id: folders then a name, in lower-case letters, digits and hyphens'),
    );
  });

  // A fresh clone with no guide has no content/guides folder at all, as git keeps no empty folder.
  it("lists nothing for a root that is not there", () => {
    expect(figureIds(path.join(tempDir("figure-ids-none"), "guides"))).toEqual([]);
  });

  it("lists nothing for a root that holds no guide", () => {
    expect(figureIds(tempDir("figure-ids-empty"))).toEqual([]);
  });

  it("still fails on a folder that is there but cannot be read", () => {
    const root = tempDir("figure-ids-unreadable");
    writeFiles(root, { "g/animations/t.trace.json": "{}" });
    const denied = Object.assign(new Error(`EACCES: permission denied, scandir '${path.join(root, "g")}'`), { code: "EACCES" });
    const real = fs.readdirSync;
    vi.spyOn(fs, "readdirSync").mockImplementation(((...args: Parameters<typeof real>) => {
      if (args[0] === path.join(root, "g")) throw denied;
      return real(...args);
    }) as typeof real);
    expect(() => figureIds(root)).toThrow(denied);
  });

  // fs.existsSync says false for a path it may not look at, so it cannot tell missing from denied.
  it("still fails on a root that is there but cannot be reached, rather than calling it missing", () => {
    const parent = tempDir("figure-ids-denied");
    writeFiles(parent, { "guides/g/animations/t.trace.json": "{}" });
    fs.chmodSync(parent, 0o000);
    try {
      expect(() => figureIds(path.join(parent, "guides"))).toThrow(/EACCES/);
    } finally {
      fs.chmodSync(parent, 0o700);
    }
  });

  it("still fails on a root that is there but cannot be read", () => {
    const root = tempDir("figure-ids-unreadable-root");
    writeFiles(root, { "g/animations/t.trace.json": "{}" });
    fs.chmodSync(root, 0o000);
    try {
      expect(() => figureIds(root)).toThrow(/EACCES/);
    } finally {
      fs.chmodSync(root, 0o700);
    }
  });

  it("still fails on a root that is a file, not a folder", () => {
    const root = tempDir("figure-ids-file");
    writeFiles(root, { guides: "" });
    expect(() => figureIds(path.join(root, "guides"))).toThrow(/ENOTDIR/);
  });

  it("fails on an animations folder with no guide around it", () => {
    const root = tempDir("figure-ids-top");
    writeFiles(root, { "animations/put.trace.json": "{}" });
    expect(() => figureIds(root)).toThrow(
      new Error('animations/put.trace.json: "put" is not a figure id: folders then a name, in lower-case letters, digits and hyphens'),
    );
  });
});
