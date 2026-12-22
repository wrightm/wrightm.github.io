import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tempDir, writeFiles } from "../../test/temp";
import { CONTENT, FIXTURE_GUIDES, stillPath } from "./load";
import { stillParams, stillResponse } from "./still-route";

const trace = fs.readFileSync(path.join(CONTENT, "hash-map/animations/put.trace.json"), "utf8");
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><title>still ü</title></svg>\n';

/** A content/guides folder with "g/t" drawn, "g/bare" with no still, and an svg with no trace. */
function guides() {
  const root = tempDir("still-route");
  writeFiles(root, {
    "g/animations/t.trace.json": trace,
    "g/animations/t.svg": SVG,
    "g/animations/bare.trace.json": trace,
    "g/animations/orphan.svg": SVG,
    "a/b/animations/deep.trace.json": trace,
    "a/b/animations/deep.svg": SVG,
  });
  return root;
}

describe("stillParams", () => {
  it("lists every figure as its folders, then its name with .svg", () => {
    expect(stillParams([guides()])).toEqual([
      { id: ["a", "b", "deep.svg"] },
      { id: ["g", "bare.svg"] },
      { id: ["g", "t.svg"] },
    ]);
  });

  it("lists the figures of every root it is given", () => {
    const other = tempDir("still-route-other");
    writeFiles(other, { "f/animations/x.trace.json": trace });
    expect(stillParams([guides(), other])).toContainEqual({ id: ["f", "x.svg"] });
    expect(stillParams([guides(), other])).toContainEqual({ id: ["g", "t.svg"] });
  });

  it("lists the site's three hash map stills and the fixture's", () => {
    expect(stillParams()).toEqual([
      { id: ["example", "first-part", "put.svg"] },
      { id: ["hash-map", "high-bits.svg"] },
      { id: ["hash-map", "put.svg"] },
      { id: ["hash-map", "resize.svg"] },
    ]);
  });
});

describe("stillResponse", () => {
  it("answers a drawn figure with its committed bytes as image/svg+xml", async () => {
    const response = stillResponse(["g", "t.svg"], [guides()]);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    expect(await response.text()).toBe(SVG);
  });

  it("answers a deeper figure from its own folders", async () => {
    expect(await stillResponse(["a", "b", "deep.svg"], [guides()]).text()).toBe(SVG);
  });

  it("serves the committed still, byte for byte", async () => {
    const response = stillResponse(["hash-map", "put.svg"]);
    expect(Buffer.from(await response.arrayBuffer()).equals(fs.readFileSync(stillPath("hash-map/put")))).toBe(true);
  });

  it("answers a figure from whichever root holds it", async () => {
    const other = tempDir("still-route-other");
    writeFiles(other, { "f/animations/x.trace.json": trace, "f/animations/x.svg": "<svg>other</svg>" });
    expect(await stillResponse(["f", "x.svg"], [guides(), other]).text()).toBe("<svg>other</svg>");
    expect(await stillResponse(["g", "t.svg"], [guides(), other]).text()).toBe(SVG);
  });

  it("serves the fixture's committed still, byte for byte", async () => {
    const response = stillResponse(["example", "first-part", "put.svg"]);
    expect(response.status).toBe(200);
    const file = stillPath("example/first-part/put", FIXTURE_GUIDES);
    expect(Buffer.from(await response.arrayBuffer()).equals(fs.readFileSync(file))).toBe(true);
  });

  it("fails the build, naming the file and the command, for a figure whose still is missing", () => {
    expect(() => stillResponse(["g", "bare.svg"], [guides()])).toThrow(
      "g/bare: no still at g/animations/bare.svg; run pnpm stills to draw it",
    );
  });

  it.each<[string, string[]]>([
    ["a name that is not a figure", ["g", "nope.svg"]],
    ["a still with no trace", ["g", "orphan.svg"]],
    ["no .svg", ["g", "t"]],
    ["the trace's own name", ["g", "t.trace.json"]],
    ["a name that ends .svg.svg", ["g", "t.svg.svg"]],
    ["a name with .svg in the middle", ["g", "t.svg.x"]],
    ["a folder only", ["g"]],
    ["nothing", []],
    ["a step too far", ["g", "t.svg", "more"]],
    ["a way out of the folder", ["..", "g", "t.svg"]],
    ["a way back in", ["g", "..", "g", "t.svg"]],
    ["upper case", ["g", "T.svg"]],
    ["just .svg", ["g", ".svg"]],
  ])("answers 404 for %s", async (_what, segments) => {
    const response = stillResponse(segments, [guides()]);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not found");
  });
});
