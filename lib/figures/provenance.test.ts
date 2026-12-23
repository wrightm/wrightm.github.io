import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COMMITTED_FIGURES, guidesOf } from "../../test/figures";
import { tempDir, writeFiles } from "../../test/temp";
import { CONTENT, FIGURE_ROOTS, FIXTURE_GUIDES } from "./load";
import { checkProvenance, figureGuides, originProblems } from "./provenance";

const COMMIT = "182132d30a7c2cee4b3b3a2fc6a37be3ccd9c9ed";
const sha = (text: string) => crypto.createHash("sha256").update(text).digest("hex");
const AGAIN = `so it was edited by hand: copy it again from the learning repo, wrightm/dsa-and-system-design-patterns at ${COMMIT}`;

const FILES = {
  "animations/put.trace.json": "{}",
  "sources/Map.java": "class Map {}\n",
};

/** A guide folder named "g" holding `files`, and a provenance.json recording `record` unless it is null. */
function guide(record: unknown = provenanceOf(FILES), files: Record<string, string> = FILES) {
  const dir = path.join(tempDir("provenance"), "g");
  writeFiles(dir, record === null ? files : { ...files, "provenance.json": JSON.stringify(record) });
  return dir;
}

function provenanceOf(files: Record<string, string>, commit = COMMIT) {
  return {
    repo: "wrightm/dsa-and-system-design-patterns",
    commit,
    files: Object.fromEntries(Object.entries(files).map(([file, text]) => [file, sha(text)])),
  };
}

/** Make the file system list every folder backwards, as Linux may list it in any order. */
function listBackwards() {
  const real = fs.readdirSync;
  vi.spyOn(fs, "readdirSync").mockImplementation(((...args: Parameters<typeof real>) =>
    (real(...args) as unknown[]).reverse()) as typeof real);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("figureGuides", () => {
  it("finds every folder holding animations or sources, however deep, sorted", () => {
    const root = tempDir("guides");
    writeFiles(root, {
      "z/animations/a.trace.json": "{}",
      "a/b/sources/Map.java": "",
      "m/sources/Set.java": "",
      "m/animations/s.trace.json": "{}",
      "m/sources/animations/old.trace.json": "{}",
      "plain/notes.md": "",
    });
    expect(figureGuides(root)).toEqual(["a/b", "m", "z"].map((g) => path.join(root, g)));
  });

  it("sorts what it finds, whatever order the file system lists it in", () => {
    const root = tempDir("guides");
    writeFiles(root, { "a/c/sources/Map.java": "", "a-b/sources/Map.java": "", "z/sources/Map.java": "" });
    listBackwards();
    expect(figureGuides(root)).toEqual(["a-b", "a/c", "z"].map((g) => path.join(root, g)));
  });

  // A fresh clone with no guide has no content/guides folder at all, as git keeps no empty folder.
  it("finds nothing in a root that is not there", () => {
    expect(figureGuides(path.join(tempDir("guides-none"), "guides"))).toEqual([]);
  });

  it("finds nothing in a root that holds no guide", () => {
    expect(figureGuides(tempDir("guides-empty"))).toEqual([]);
  });

  it("still fails on a folder that is there but cannot be read", () => {
    const root = tempDir("guides-unreadable");
    writeFiles(root, { "g/sources/Map.java": "" });
    const denied = Object.assign(new Error(`EACCES: permission denied, scandir '${path.join(root, "g")}'`), { code: "EACCES" });
    const real = fs.readdirSync;
    vi.spyOn(fs, "readdirSync").mockImplementation(((...args: Parameters<typeof real>) => {
      if (args[0] === path.join(root, "g")) throw denied;
      return real(...args);
    }) as typeof real);
    expect(() => figureGuides(root)).toThrow(denied);
  });

  // fs.existsSync says false for a path it may not look at, so it cannot tell missing from denied.
  it("still fails on a root that is there but cannot be reached, rather than calling it missing", () => {
    const parent = tempDir("guides-denied");
    writeFiles(parent, { "guides/g/sources/Map.java": "" });
    fs.chmodSync(parent, 0o000);
    try {
      expect(() => figureGuides(path.join(parent, "guides"))).toThrow(/EACCES/);
    } finally {
      fs.chmodSync(parent, 0o700);
    }
  });

  it("still fails on a root that is there but cannot be read", () => {
    const root = tempDir("guides-unreadable-root");
    writeFiles(root, { "g/sources/Map.java": "" });
    fs.chmodSync(root, 0o000);
    try {
      expect(() => figureGuides(root)).toThrow(/EACCES/);
    } finally {
      fs.chmodSync(root, 0o700);
    }
  });

  it("still fails on a root that is a file, not a folder", () => {
    const root = tempDir("guides-file");
    writeFiles(root, { guides: "" });
    expect(() => figureGuides(path.join(root, "guides"))).toThrow(/ENOTDIR/);
  });

  // The site has no guide until the hash map returns, and a clone then has no content/guides.
  it("finds no guide in the site's content by default, which holds none", () => {
    expect(figureGuides()).toEqual([]);
    expect(guidesOf(COMMITTED_FIGURES.site).map((g) => path.join(CONTENT, g))).toEqual([]);
  });

  it("finds the guide of every committed fixture figure", () => {
    expect(figureGuides(FIXTURE_GUIDES)).toEqual(guidesOf(COMMITTED_FIGURES.fixtures).map((g) => path.join(FIXTURE_GUIDES, g)));
  });
});

describe("checkProvenance", () => {
  it("passes a guide whose every file is listed with its SHA-256", () => {
    expect(checkProvenance(guide())).toEqual([]);
  });

  it("passes the committed guides", () => {
    const guides = FIGURE_ROOTS.flatMap((root) => figureGuides(root));
    expect(guides).toHaveLength(guidesOf(COMMITTED_FIGURES.site).length + guidesOf(COMMITTED_FIGURES.fixtures).length);
    for (const dir of guides) expect(checkProvenance(dir), dir).toEqual([]);
  });

  it("records the fixture part's figure as a byte-for-byte copy of the kit's hash table put, from the same commit", () => {
    const hash = path.join(FIXTURE_GUIDES, "hash-table");
    const fixture = path.join(FIXTURE_GUIDES, "example/first-part");
    for (const file of ["animations/put.trace.json", "sources/ChainedHashMap.java"]) {
      expect(fs.readFileSync(path.join(fixture, file)).equals(fs.readFileSync(path.join(hash, file))), file).toBe(true);
    }
    const record = (dir: string) => JSON.parse(fs.readFileSync(path.join(dir, "provenance.json"), "utf8")) as Record<string, unknown>;
    const { repo, commit, files } = record(hash) as { repo: string; commit: string; files: Record<string, string> };
    expect(record(fixture)).toEqual({
      repo,
      commit,
      files: {
        "animations/put.trace.json": files["animations/put.trace.json"],
        "sources/ChainedHashMap.java": files["sources/ChainedHashMap.java"],
      },
    });
  });

  it("fails a guide with figures and no provenance.json", () => {
    expect(checkProvenance(guide(null))).toEqual([
      "g/provenance.json: missing; a guide with figures records the commit its files were copied from",
    ]);
    expect(checkProvenance(guide(null, { "sources/Map.java": "" }))).toHaveLength(1);
  });

  it("fails a trace or source file that is not listed", () => {
    const files = { ...FILES, "animations/new.trace.json": "{}", "sources/New.java": "" };
    expect(checkProvenance(guide(provenanceOf(FILES), files))).toEqual([
      "g/animations/new.trace.json: not listed in provenance.json",
      "g/sources/New.java: not listed in provenance.json",
    ]);
  });

  it("lists the files that are not listed in order, whatever order the file system lists them in", () => {
    const files = { ...FILES, "animations/a.trace.json": "{}", "animations/b.trace.json": "{}" };
    const dir = guide(provenanceOf(FILES), files);
    listBackwards();
    expect(checkProvenance(dir)).toEqual([
      "g/animations/a.trace.json: not listed in provenance.json",
      "g/animations/b.trace.json: not listed in provenance.json",
    ]);
  });

  it("does not ask for a still, or anything else in animations, to be listed", () => {
    const files = { ...FILES, "animations/put.svg": "<svg/>", "animations/notes.txt": "" };
    expect(checkProvenance(guide(provenanceOf(FILES), files))).toEqual([]);
  });

  it("fails a listed file that is not in the guide", () => {
    const record = provenanceOf({ ...FILES, "sources/Gone.java": "" });
    expect(checkProvenance(guide(record))).toEqual(["g/sources/Gone.java: listed in provenance.json but not in the guide"]);
  });

  it("fails a file whose SHA-256 differs from the recorded one, saying it was edited by hand", () => {
    const files = { ...FILES, "sources/Map.java": "class Map { int edited; }\n" };
    expect(checkProvenance(guide(provenanceOf(FILES), files))).toEqual([
      `g/sources/Map.java: its SHA-256 is not the one in provenance.json, ${AGAIN}`,
    ]);
  });

  it.each([COMMIT.slice(1), `${COMMIT}0`, COMMIT.toUpperCase(), `${COMMIT.slice(1)}g`, 182132, [COMMIT]])(
    "fails a commit that is not 40 lower-case hexadecimal characters: %j",
    (commit) => {
      expect(checkProvenance(guide({ ...provenanceOf(FILES), commit }))).toEqual([
        `g/provenance.json: commit must be 40 lower-case hexadecimal characters, found ${JSON.stringify(commit)}`,
      ]);
    },
  );

  it.each([["wrightm"], ["wrightm/"], ["/x"], ["a/b/c"], ["a b/c"], [""], [undefined], [7], [["a/b"]]])(
    "fails a repo that is not an owner and a name on GitHub: %j",
    (repo) => {
      expect(checkProvenance(guide({ ...provenanceOf(FILES), repo }))).toEqual([
        `g/provenance.json: repo must be <owner>/<name> on GitHub, found ${JSON.stringify(repo)}`,
      ]);
    },
  );

  it.each([[undefined], [null], [[]], ["x"], [{ "sources/Map.java": 1 }],
    [{ "sources/Map.java": [sha(FILES["sources/Map.java"])] }],
    [{ "sources/Map.java": "not a SHA-256" }],
    [{ "sources/Map.java": `x${sha(FILES["sources/Map.java"])}` }],
    [{ "sources/Map.java": `${sha(FILES["sources/Map.java"])}x` }],
    [{ ...provenanceOf(FILES).files, "sources/Map.java": 1 }],
  ])("fails a files record that is not a map of SHA-256s: %j", (files) => {
    expect(checkProvenance(guide({ ...provenanceOf(FILES), files }))).toEqual([
      "g/provenance.json: files must map each copied file to its SHA-256",
    ]);
  });

  it("names a provenance.json that is not JSON", () => {
    const dir = guide(null, { ...FILES, "provenance.json": "{ nope" });
    expect(() => checkProvenance(dir)).toThrow(/^g\/provenance\.json: not valid JSON \(.+\)$/);
  });

  it("passes a guide with no figures and no provenance.json", () => {
    expect(checkProvenance(guide(null, { "notes.md": "" }))).toEqual([]);
  });
});

describe("originProblems", () => {
  it("passes a repo of an owner and a name, and a full commit", () => {
    expect(originProblems({ repo: "o.x/r-1_2", commit: COMMIT }, "p")).toEqual([]);
  });

  it("names each of a bad repo and a bad commit, after the file it was shown as", () => {
    expect(originProblems({ repo: "o", commit: "abc" }, "p")).toEqual([
      'p: repo must be <owner>/<name> on GitHub, found "o"',
      'p: commit must be 40 lower-case hexadecimal characters, found "abc"',
    ]);
  });
});
