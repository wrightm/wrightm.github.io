import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tempDir, writeFiles } from "../../test/temp";
import { FIXTURES, latestGuide, loadLibrary, neighbours, type Guide } from "./guides";

const SERIES = "- slug: s\n  title: Series S\n  summary: About S.\n- slug: t\n  title: Series T\n  summary: About T.\n";

/** Front matter for a guide dated `date`, with `extra` lines. */
const page = (date: string, extra: string[] = [], body = "Some words here.\n") =>
  `---\ntitle: Title ${date}\nsummary: Summary.\ndate: ${date}\ntags: [x]\n${extra.join("\n")}${extra.length ? "\n" : ""}---\n${body}`;
const part = (series: string, n: number, date = "2026-01-01") => page(date, [`series: ${series}`, `part: ${n}`]);

/** A content folder: series.yaml, popular.yaml and the guides, each guide's path mapped to its index.md text. */
function content(guides: Record<string, string>, { series = SERIES, popular = "[]\n" } = {}) {
  const root = tempDir("library");
  writeFiles(root, {
    "series.yaml": series,
    "popular.yaml": popular,
    ...Object.fromEntries(Object.entries(guides).map(([p, text]) => [`guides/${p}/index.md`, text])),
  });
  return root;
}

const failure = (root: string) => {
  try {
    loadLibrary(root);
  } catch (error) {
    return (error as Error).message;
  }
  return "did not throw";
};
/** Reads a library once, when a test first asks for it, so that a fault in the code fails a test and not the file. */
const lazy = <T,>(make: () => T) => {
  let made: { value: T } | undefined;
  return () => (made ??= { value: make() }).value;
};
const paths = (guides: Guide[]) => guides.map((g) => g.path);

const COMMIT = "0123456789abcdef0123456789abcdef01234567";
const OTHER = "fedcba9876543210fedcba9876543210fedcba98";
/** A guide's provenance.json, naming the repository and commit its files were copied from. */
const provenance = (repo: string, commit: string) => JSON.stringify({ repo, commit, files: {} });

afterEach(() => vi.restoreAllMocks());

describe("FIXTURES", () => {
  it("is the absolute path of fixtures/content, where the build runs", () => {
    expect(FIXTURES).toBe(path.join(path.resolve(import.meta.dirname, "..", ".."), "fixtures", "content"));
    expect(path.isAbsolute(FIXTURES)).toBe(true);
  });
});

describe("loadLibrary", () => {
  it("makes a guide of its front matter, its body, its address, its reading time and its figure count", () => {
    const body = `${Array.from({ length: 250 }, () => "w").join(" ")}\n\n![x](animations/put.svg)\n`;
    const { all } = loadLibrary(content({ solo: page("2026-03-04", [], body) }));
    expect(all).toEqual([
      {
        title: "Title 2026-03-04",
        summary: "Summary.",
        date: "2026-03-04",
        tags: ["x"],
        path: "solo",
        url: "/guides/solo/",
        body,
        minutes: 2,
        figures: 1,
      },
    ]);
  });

  it("gives a deeper guide its whole path in its address", () => {
    const { all } = loadLibrary(content({ "s/one": part("s", 1) }));
    expect(all[0]).toMatchObject({ path: "s/one", url: "/guides/s/one/", series: "s", part: 1 });
  });

  it("puts the series in the order of series.yaml, each with its parts in part order", () => {
    const library = loadLibrary(content({ "t/z": part("t", 1), "s/b": part("s", 2), "s/a": part("s", 10), "s/c": part("s", 1) }));
    expect(library.series.map((s) => s.slug)).toEqual(["s", "t"]);
    expect(library.series.map((s) => ({ title: s.title, summary: s.summary }))).toEqual([
      { title: "Series S", summary: "About S." },
      { title: "Series T", summary: "About T." },
    ]);
    expect(library.series.map((s) => paths(s.parts))).toEqual([["s/c", "s/b", "s/a"], ["t/z"]]);
  });

  it("lists a series with no parts", () => {
    expect(loadLibrary(content({})).series.map((s) => [s.slug, s.parts])).toEqual([["s", []], ["t", []]]);
  });

  it("keeps the standalone guides out of the series, and every guide in all, newest first", () => {
    const library = loadLibrary(
      content({ old: page("2025-12-31"), "s/a": part("s", 1, "2026-02-01"), new: page("2026-03-01"), mid: page("2026-01-15") }),
    );
    expect(paths(library.standalone)).toEqual(["new", "mid", "old"]);
    expect(paths(library.all)).toEqual(["new", "s/a", "mid", "old"]);
  });

  it("puts guides of one day in order of path", () => {
    const library = loadLibrary(content({ b: page("2026-01-01"), a: page("2026-01-01"), c: page("2026-01-02") }));
    expect(paths(library.all)).toEqual(["c", "a", "b"]);
    expect(paths(library.standalone)).toEqual(["c", "a", "b"]);
  });

  it("puts the popular guides in the order popular.yaml names them", () => {
    const library = loadLibrary(content({ a: page("2026-01-01"), "s/x": part("s", 1), b: page("2026-01-02") }, { popular: "- b\n- s/x\n" }));
    expect(paths(library.popular)).toEqual(["b", "s/x"]);
  });

  it("reads the same guide once in a series, in all and in popular", () => {
    const library = loadLibrary(content({ "s/x": part("s", 1) }, { popular: "- s/x\n" }));
    expect(library.popular[0]).toBe(library.all[0]);
    expect(library.series[0]!.parts[0]).toBe(library.all[0]);
  });

  it("reads only folders with an index.md as guides, and at any depth", () => {
    const root = content({ "s/one": part("s", 1), plain: page("2026-01-01") });
    writeFiles(root, { "guides/other/animations/put.trace.json": "{}", "guides/other/notes.md": "no front matter" });
    expect(paths(loadLibrary(root).all)).toEqual(["plain", "s/one"]);
  });

  it("is not troubled by a folder that has figures and no index.md, as a guide's has before its article arrives", () => {
    const root = content({});
    writeFiles(root, {
      "guides/hash-map/animations/put.trace.json": "{}",
      "guides/hash-map/sources/Map.java": "class Map {}",
      "guides/hash-map/provenance.json": "{}",
    });
    expect(loadLibrary(root).all).toEqual([]);
  });

  it("reads a library with no guides folder as having no guides", () => {
    const root = tempDir("library-empty");
    writeFiles(root, { "series.yaml": "[]\n", "popular.yaml": "[]\n" });
    expect(loadLibrary(root)).toEqual({ series: [], standalone: [], all: [], popular: [] });
  });

  it("reads the folders in order of path, whatever order the file system lists them in", () => {
    const root = content({ b: page("2026-01-01"), a: page("2026-01-01"), "c/d": page("2026-01-01"), "c/e": page("2026-01-01") });
    const real = fs.readdirSync;
    vi.spyOn(fs, "readdirSync").mockImplementation(((...args: Parameters<typeof real>) =>
      (real(...args) as unknown[]).reverse()) as typeof real);
    expect(paths(loadLibrary(root).all)).toEqual(["a", "b", "c/d", "c/e"]);
  });

  it("reads a guide folder that has both an index.md and a guide below it", () => {
    expect(paths(loadLibrary(content({ g: page("2026-01-02"), "g/h": page("2026-01-01") })).all)).toEqual(["g", "g/h"]);
  });

  it("keeps a guide's source when it names the repository and commit its provenance.json records", () => {
    const source = `https://github.com/o/r/blob/${COMMIT}/x/`;
    const root = content({ g: page("2026-01-01", [`source: ${source}`]) });
    writeFiles(root, { "guides/g/provenance.json": provenance("o/r", COMMIT) });
    expect(loadLibrary(root).all[0]!.source).toBe(source);
  });

  it("keeps a source as it is when the guide has no provenance.json, as a guide with no figures has none", () => {
    const source = `https://github.com/o/r/blob/${COMMIT}/x/`;
    expect(loadLibrary(content({ g: page("2026-01-01", [`source: ${source}`]) })).all[0]!.source).toBe(source);
  });

  it("reads a guide with a provenance.json and no source", () => {
    const root = content({ g: page("2026-01-01") });
    writeFiles(root, { "guides/g/provenance.json": provenance("o/r", COMMIT) });
    expect(loadLibrary(root).all[0]).not.toHaveProperty("source");
  });

  it("reads Windows line endings in a guide", () => {
    const { all } = loadLibrary(content({ g: page("2026-01-01").replace(/\n/g, "\r\n") }));
    expect(all[0]!.title).toBe("Title 2026-01-01");
  });

  describe("fails, naming the file and the problem,", () => {
    it.each([
      ["a missing title", "---\nsummary: S\ndate: 2026-01-01\ntags: []\n---\n", "title must be"],
      ["a stray status", "---\ntitle: T\nsummary: S\ndate: 2026-01-01\ntags: []\nstatus: published\n---\n", 'unknown key "status"'],
      ["a front matter never closed", "---\ntitle: T\n", "never closed"],
    ])("on %s", (_what, text, message) => {
      const root = content({ "s/bad": text });
      expect(failure(root)).toContain(`guides/s/bad/index.md: `);
      expect(failure(root)).toContain(message);
    });

    it("on a part of a series that series.yaml does not declare", () => {
      expect(failure(content({ "ghost/one": part("ghost", 1) }))).toBe(
        'guides/ghost/one/index.md: series "ghost" is not declared in series.yaml (declared: s, t)',
      );
    });

    it("on a part of a series when none is declared", () => {
      expect(failure(content({ "ghost/one": part("ghost", 1) }, { series: "[]\n" }))).toBe(
        'guides/ghost/one/index.md: series "ghost" is not declared in series.yaml (declared: none)',
      );
    });

    it("on two parts of one series with the same part number", () => {
      expect(failure(content({ "s/a": part("s", 2), "s/b": part("s", 2) }))).toBe(
        'guides/s/b/index.md: part 2 of series "s" is also claimed by guides/s/a/index.md',
      );
    });

    it("on two parts with the same number, whatever order the folders are read in", () => {
      expect(failure(content({ "s/b": part("s", 1), "s/a": part("s", 1) }))).toBe(
        'guides/s/b/index.md: part 1 of series "s" is also claimed by guides/s/a/index.md',
      );
    });

    it("but not when two series each have a part 1", () => {
      expect(paths(loadLibrary(content({ "s/a": part("s", 1), "t/a": part("t", 1) })).all)).toHaveLength(2);
    });

    it.each([["other/one"], ["s"], ["s/a/b"], ["t/one"]])("on a part of series s that is in the folder %s", (where) => {
      expect(failure(content({ [where]: part("s", 1) }))).toBe(
        `guides/${where}/index.md: a part of series "s" must be in a folder named guides/s/<name>/`,
      );
    });

    it("on a standalone guide whose slug is a series slug", () => {
      expect(failure(content({ s: page("2026-01-01") }))).toBe(
        'guides/s/index.md: a guide that is in no series cannot be named "s", the slug of a series',
      );
    });

    it("on a standalone guide inside a series folder", () => {
      expect(failure(content({ "t/lonely": page("2026-01-01") }))).toBe(
        'guides/t/lonely/index.md: a guide that is in no series cannot be in guides/t/, the folder of a series',
      );
    });

    it("on a source whose commit is not the one provenance.json records the guide's files were copied from", () => {
      const root = content({ g: page("2026-01-01", [`source: https://github.com/o/r/blob/${OTHER}/x/`]) });
      writeFiles(root, { "guides/g/provenance.json": provenance("o/r", COMMIT) });
      expect(failure(root)).toBe(
        `guides/g/index.md: source names commit ${OTHER}, but provenance.json records that the guide's files were copied from o/r at ${COMMIT}; the links must show the code the figures were recorded from`,
      );
    });

    it("on a source in another repository from the one provenance.json names", () => {
      const root = content({ g: page("2026-01-01", [`source: https://github.com/o/other/blob/${COMMIT}/x/`]) });
      writeFiles(root, { "guides/g/provenance.json": provenance("o/r", COMMIT) });
      expect(failure(root)).toBe(
        `guides/g/index.md: source names o/other at ${COMMIT}, but provenance.json records that the guide's files were copied from o/r at ${COMMIT}; the links must show the code the figures were recorded from`,
      );
    });

    it("on a provenance.json whose repo or commit is not one, naming it, before comparing it with the source", () => {
      const root = content({ g: page("2026-01-01", [`source: https://github.com/o/r/blob/${COMMIT}/x/`]) });
      writeFiles(root, { "guides/g/provenance.json": JSON.stringify({ commit: "main", files: {} }) });
      expect(failure(root)).toBe(
        'guides/g/provenance.json: repo must be <owner>/<name> on GitHub, found undefined; guides/g/provenance.json: commit must be 40 lower-case hexadecimal characters, found "main"',
      );
    });

    it("on a provenance.json that is not JSON, naming it", () => {
      const root = content({ g: page("2026-01-01", [`source: https://github.com/o/r/blob/${COMMIT}/x/`]) });
      writeFiles(root, { "guides/g/provenance.json": "{" });
      expect(failure(root)).toMatch(/^guides\/g\/provenance\.json: not valid JSON \(/);
    });

    it("on a popular entry that is no guide", () => {
      expect(failure(content({ a: page("2026-01-01"), b: page("2026-01-02") }, { popular: "- a\n- nope\n" }))).toBe(
        'popular.yaml: "nope" is not a guide; the guides are b, a',
      );
    });

    it("on a popular entry when there are no guides", () => {
      expect(failure(content({}, { popular: "- nope\n" }))).toBe('popular.yaml: "nope" is not a guide; the guides are none');
    });

    it("on a series.yaml or popular.yaml that is wrong", () => {
      expect(failure(content({}, { series: "- a\n" }))).toMatch(/^series\.yaml: /);
      expect(failure(content({}, { popular: "x: y\n" }))).toMatch(/^popular\.yaml: /);
    });
  });
});

describe("neighbours", () => {
  const library = lazy(() =>
    loadLibrary(content({ "s/a": part("s", 1), "s/b": part("s", 2), "s/c": part("s", 3), "t/a": part("t", 1), alone: page("2026-01-01") })),
  );
  const guide = (p: string) => library().all.find((g) => g.path === p)!;

  it("gives the first part no previous and the next part", () => {
    expect(neighbours(library(), guide("s/a"))).toEqual({ previous: null, next: guide("s/b") });
  });

  it("gives a middle part both", () => {
    expect(neighbours(library(), guide("s/b"))).toEqual({ previous: guide("s/a"), next: guide("s/c") });
  });

  it("gives the last part no next", () => {
    expect(neighbours(library(), guide("s/c"))).toEqual({ previous: guide("s/b"), next: null });
  });

  it("gives a part alone in its series neither", () => {
    expect(neighbours(library(), guide("t/a"))).toEqual({ previous: null, next: null });
  });

  it("stays in the series", () => {
    expect(neighbours(library(), guide("s/c")).next).toBeNull();
  });

  it("gives a standalone guide neither", () => {
    expect(neighbours(library(), guide("alone"))).toEqual({ previous: null, next: null });
  });
});

describe("the committed content", () => {
  const library = lazy(() => loadLibrary());
  const hashMap = () => library().all.find((g) => g.path === "hash-map")!;

  it("declares the Lucene series, which has no parts yet", () => {
    expect(library().series.map((s) => [s.slug, s.parts])).toEqual([["lucene", []]]);
  });

  it("has one guide, the hash map, standing alone, with three figures, dated 18 November 2026", () => {
    expect(paths(library().all)).toEqual(["hash-map"]);
    expect(paths(library().standalone)).toEqual(["hash-map"]);
    expect(hashMap()).toMatchObject({
      title: "Hash map: from a list of pairs to java.util.HashMap",
      date: "2026-11-18",
      tags: ["data-structures", "hashing", "jdk-source"],
      url: "/guides/hash-map/",
      figures: 3,
    });
    expect(hashMap().series).toBeUndefined();
  });

  it("has no popular guide", () => {
    expect(library().popular).toEqual([]);
  });

  it("has the hash map's links resolve against its folder in the learning repo at the commit its figures were copied from", () => {
    const { repo, commit } = JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "guides", "hash-map", "provenance.json"), "utf8"));
    expect(hashMap().source).toBe(`https://github.com/${repo}/blob/${commit}/data-structures/src/main/java/learn/ds/hashmap/`);
  });
});

describe("the fixtures", () => {
  const loaded = lazy(() => loadLibrary(FIXTURES));
  const guide = (p: string) => loaded().all.find((g) => g.path === p)!;

  it("declare the example series, with parts 1 and 2 in order", () => {
    expect(loaded().series).toHaveLength(1);
    const [example] = loaded().series;
    expect(example).toMatchObject({ slug: "example", title: "An example series" });
    expect(example!.parts.map((g) => [g.path, g.part])).toEqual([["example/first-part", 1], ["example/second-part", 2]]);
  });

  it("have one standalone guide, and list every guide newest first", () => {
    expect(paths(loaded().standalone)).toEqual(["alone"]);
    expect(paths(loaded().all)).toEqual(["example/second-part", "example/first-part", "alone"]);
  });

  it("name two popular guides", () => {
    expect(paths(loaded().popular)).toEqual(["alone", "example/first-part"]);
  });

  it("have a first part whose neighbours are no previous and the second part", () => {
    expect(neighbours(loaded(), guide("example/first-part"))).toEqual({ previous: null, next: guide("example/second-part") });
  });

  it("have a standalone guide with neither neighbour", () => {
    expect(neighbours(loaded(), guide("alone"))).toEqual({ previous: null, next: null });
  });

  it("say, in the first line of prose, that they are fixtures and never published", () => {
    for (const g of loaded().all) {
      const first = g.body.split("\n").find((line) => line.trim() !== "" && !line.startsWith("#"))!;
      expect(first, g.path).toMatch(/fixture/i);
      expect(first, g.path).toMatch(/never published/i);
    }
  });

  it("have no relative link, which the page renderer cannot place", () => {
    for (const g of loaded().all) expect(g.body, g.path).not.toMatch(/(?<!!)\[[^\]]*\]\((?!https?:|\/|#|mailto:)/);
  });

  it("show the first part's one figure, and no other guide shows any", () => {
    expect(loaded().all.map((g) => [g.path, g.figures])).toEqual([["example/second-part", 0], ["example/first-part", 1], ["alone", 0]]);
  });

  it("take a minute or so to read", () => {
    for (const g of loaded().all) expect(g.minutes, g.path).toBe(1);
  });
});

describe("latestGuide", () => {
  it("is the newest guide of the library", () => {
    const library = loadLibrary(FIXTURES);
    expect(latestGuide(library)).toBe(library.all[0]);
    expect(latestGuide(library)!.path).toBe("example/second-part");
  });

  it("is null for a library with no guide", () => {
    expect(latestGuide({ series: [], standalone: [], all: [], popular: [] })).toBeNull();
  });

  it("is the hash map for the committed content, its one guide", () => {
    expect(latestGuide(loadLibrary())!.path).toBe("hash-map");
  });
});
