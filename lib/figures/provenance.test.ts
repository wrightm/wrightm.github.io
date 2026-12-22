import crypto from "node:crypto";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tempDir, writeFiles } from "../../test/temp";
import { CONTENT } from "./load";
import { checkProvenance, figureGuides } from "./provenance";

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

describe("figureGuides", () => {
  it("finds every folder holding animations or sources, however deep, sorted", () => {
    const root = tempDir("guides");
    writeFiles(root, {
      "z/animations/a.trace.json": "{}",
      "a/b/sources/Map.java": "",
      "m/sources/Set.java": "",
      "m/animations/s.trace.json": "{}",
      "plain/notes.md": "",
    });
    expect(figureGuides(root)).toEqual(["a/b", "m", "z"].map((g) => path.join(root, g)));
  });

  it("finds the hash map guide in the site's content by default", () => {
    expect(figureGuides()).toEqual([path.join(CONTENT, "hash-map")]);
  });
});

describe("checkProvenance", () => {
  it("passes a guide whose every file is listed with its SHA-256", () => {
    expect(checkProvenance(guide())).toEqual([]);
  });

  it("passes the committed guides", () => {
    const guides = figureGuides();
    expect(guides.length).toBeGreaterThan(0);
    for (const dir of guides) expect(checkProvenance(dir), dir).toEqual([]);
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

  it.each([COMMIT.slice(1), `${COMMIT}0`, COMMIT.toUpperCase(), `${COMMIT.slice(1)}g`, 182132])(
    "fails a commit that is not 40 lower-case hexadecimal characters: %j",
    (commit) => {
      expect(checkProvenance(guide({ ...provenanceOf(FILES), commit }))).toEqual([
        `g/provenance.json: commit must be 40 lower-case hexadecimal characters, found ${JSON.stringify(commit)}`,
      ]);
    },
  );

  it.each([[undefined], [null], [[]], ["x"], [{ "sources/Map.java": 1 }]])("fails a files record that is not a map of SHA-256s: %j", (files) => {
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
