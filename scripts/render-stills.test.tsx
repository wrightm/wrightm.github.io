import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURE_GUIDES } from "../lib/figures/load";
import { renderStill } from "../lib/render/stills";
import { validateTrace } from "../lib/trace/validate";
import { tempDir, writeFiles } from "../test/temp";
import { DEFAULTS, main } from "./render-stills";

const putText = fs.readFileSync(path.join(FIXTURE_GUIDES, "hash-table/animations/put.trace.json"), "utf8");
const animations = "content/guides/g/animations";

/** A site folder holding one guide, "g", with one trace, "g/t". */
function siteWithTrace(text = putText) {
  const site = tempDir("stills-main");
  writeFiles(site, { [`${animations}/t.trace.json`]: text });
  return site;
}

function run(site: string) {
  const out: string[] = [];
  const err: string[] = [];
  const code = main({ site, log: (l) => out.push(l), error: (l) => err.push(l) });
  return { code, out, err };
}

describe("pnpm stills", () => {
  const svg = renderStill(validateTrace(JSON.parse(putText), "put"));
  const line = (status: string) => `${status} ${animations}/t.svg (${Buffer.byteLength(svg)} bytes)`;

  it("writes a missing still, leaves a fresh one alone and rewrites a stale one", () => {
    const site = siteWithTrace();
    const still = path.join(site, animations, "t.svg");
    expect(run(site)).toEqual({ code: 0, out: [line("wrote    ")], err: [] });
    expect(fs.readFileSync(still, "utf8")).toBe(svg);

    fs.utimesSync(still, new Date(0), new Date(0));
    expect(run(site)).toEqual({ code: 0, out: [line("unchanged")], err: [] });
    expect(fs.statSync(still).mtimeMs).toBe(0);

    fs.writeFileSync(still, "stale");
    expect(run(site)).toEqual({ code: 0, out: [line("updated  ")], err: [] });
    expect(fs.readFileSync(still, "utf8")).toBe(svg);
  });

  it("draws a still for every figure, in order of id", () => {
    const site = siteWithTrace();
    writeFiles(site, { "content/guides/g/animations/a.trace.json": putText, "content/guides/f/animations/z.trace.json": putText });
    const { code, out } = run(site);
    expect(code).toBe(0);
    expect(out.map((l) => l.split(" ").filter(Boolean)[1])).toEqual([
      "content/guides/f/animations/z.svg",
      "content/guides/g/animations/a.svg",
      "content/guides/g/animations/t.svg",
    ]);
  });

  it("draws the fixtures' stills too, in order of id, and says where", () => {
    const site = siteWithTrace();
    writeFiles(site, { "fixtures/content/guides/e/p/animations/f.trace.json": putText });
    const { code, out } = run(site);
    expect(code).toBe(0);
    expect(out.map((l) => l.split(" ").filter(Boolean)[1])).toEqual([
      "fixtures/content/guides/e/p/animations/f.svg",
      "content/guides/g/animations/t.svg",
    ]);
    expect(fs.readFileSync(path.join(site, "fixtures/content/guides/e/p/animations/f.svg"), "utf8")).toBe(svg);
  });

  it("fails, naming both traces, when a figure id is in the content and in the fixtures", () => {
    const site = siteWithTrace();
    writeFiles(site, { "fixtures/content/guides/g/animations/t.trace.json": putText });
    const { code, out, err } = run(site);
    expect(code).toBe(1);
    expect(out).toEqual([]);
    expect(err).toEqual([expect.stringContaining("g/t: the same figure is in two places")]);
    expect(err[0]).toContain(path.join(site, "content/guides/g/animations/t.trace.json"));
    expect(err[0]).toContain(path.join(site, "fixtures/content/guides/g/animations/t.trace.json"));
  });

  it("names the trace, as the id and file, when it is invalid, and exits 1", () => {
    const site = siteWithTrace(JSON.stringify({ version: 2 }));
    expect(run(site)).toEqual({ code: 1, out: [], err: [expect.stringMatching(/^g\/t\.trace\.json: .*version/)] });
    expect(fs.existsSync(path.join(site, animations, "t.svg"))).toBe(false);
  });

  it("exits 1 with the message when a figure's name breaks the rule", () => {
    const site = tempDir("stills-main");
    writeFiles(site, { "content/guides/g/animations/Bad.trace.json": putText });
    const { code, out, err } = run(site);
    expect(code).toBe(1);
    expect(out).toEqual([]);
    expect(err).toEqual([expect.stringContaining("is not a figure id")]);
  });

  it("defaults to this site and the console", () => {
    expect(DEFAULTS).toEqual({
      site: path.resolve(import.meta.dirname, ".."),
      log: console.log,
      error: console.error,
    });
  });
});
