import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { describe, expect, it, vi } from "vitest";
import { FIXTURE_GUIDES, loadTrace } from "../lib/figures/load";
import { MAX_FRAMES } from "../remotion/interpolate";
import { PROBE_KIND } from "../test/figures";
import { tempDir } from "../test/temp";
import { DEFAULTS, main, type VideoDeps } from "./render-video";

const ID = "hash-map/put";
// The temporary site's put is a copy of the kit's, a byte-for-byte copy of the hash map guide's.
const KIT_PUT = "hash-table/put";
const USAGE = "usage: pnpm video <figure id> <output.mp4>";

function setUp({ frames = 90 }: { frames?: number } = {}) {
  const site = tempDir("video-site");
  const traces = path.join(site, "content/guides/hash-map/animations");
  fs.mkdirSync(traces, { recursive: true });
  fs.copyFileSync(path.join(FIXTURE_GUIDES, "hash-table/animations/put.trace.json"), path.join(traces, "put.trace.json"));
  const out: string[] = [];
  const err: string[] = [];
  const clock = [1000, 3500];
  const composition = { width: 1080, height: 1080, durationInFrames: frames };
  const deps = {
    site,
    bundle: vi.fn(async () => "http://bundle"),
    selectComposition: vi.fn(async () => composition),
    renderMedia: vi.fn(async ({ outputLocation }: { outputLocation: string }) => {
      fs.writeFileSync(outputLocation, "12345");
    }),
    now: () => clock.shift()!,
    log: (l: string) => out.push(l),
    error: (l: string) => err.push(l),
  };
  return { site, deps, typed: deps as unknown as VideoDeps, out, err, composition };
}

describe("pnpm video", () => {
  it("bundles the Remotion entry, renders the trace to the output and reports what it wrote", async () => {
    const { site, deps, typed, out, err, composition } = setUp();
    const output = path.join(tempDir("video-out"), "nested/put.mp4");
    expect(await main([ID, output], typed)).toBe(0);
    expect(err).toEqual([]);
    expect(out).toEqual([`wrote ${output}: 1080x1080, 3.0 s, 5 bytes, in 2.5 s`]);

    // The trace is the one the figure replays, read with loadTrace, and the end card names the guide.
    const inputProps = { trace: loadTrace(ID, path.join(site, "content/guides")), page: "hash-map" };
    expect(inputProps.trace).toEqual(loadTrace(KIT_PUT, FIXTURE_GUIDES));
    expect(deps.bundle).toHaveBeenCalledWith({ entryPoint: path.join(site, "remotion/index.ts") });
    expect(deps.selectComposition).toHaveBeenCalledWith({ serveUrl: "http://bundle", id: "TraceVideo", inputProps });
    expect(deps.renderMedia).toHaveBeenCalledWith({
      composition,
      serveUrl: "http://bundle",
      codec: "h264",
      outputLocation: output,
      inputProps,
    });
  });

  it("refuses a trace of a kind the video cannot draw, before bundling anything", async () => {
    const { deps, typed, out, err } = setUp();
    // The site has one kind, which loadTrace checks; a mocked loadTrace stands in for a second.
    const probe = { version: 1, id: "probe", title: "Probe", kind: PROBE_KIND, steps: [{ caption: "One.", source: null, state: {} }] };
    vi.resetModules();
    vi.doMock("../lib/figures/load", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../lib/figures/load")>()),
      loadTrace: () => probe,
    }));
    try {
      const { main: fresh } = await import("./render-video");
      // Into a temporary folder: without the refusal, the mocked render writes the file.
      expect(await fresh([ID, path.join(tempDir("video-out"), "a.mp4")], typed)).toBe(1);
    } finally {
      vi.doUnmock("../lib/figures/load");
      vi.resetModules();
    }
    expect(err).toEqual([`${ID}.trace.json: a ${JSON.stringify(PROBE_KIND)} trace, where only a "hash-table" trace will do`]);
    expect(out).toEqual([]);
    expect(deps.bundle).not.toHaveBeenCalled();
  });

  it("names the guide of a figure in folders by everything before its name", async () => {
    const { site, deps, typed } = setUp();
    const nested = path.join(site, "content/guides/series/hash-map/animations");
    fs.mkdirSync(nested, { recursive: true });
    fs.copyFileSync(path.join(site, "content/guides/hash-map/animations/put.trace.json"), path.join(nested, "put.trace.json"));
    expect(await main(["series/hash-map/put", path.join(tempDir("video-out"), "a.mp4")], typed)).toBe(0);
    expect(deps.selectComposition).toHaveBeenCalledWith(
      expect.objectContaining({ inputProps: expect.objectContaining({ page: "series/hash-map" }) }),
    );
  });

  it("writes to a relative output path from the working folder", async () => {
    const { typed, out } = setUp();
    const dir = tempDir("video-cwd");
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
    try {
      expect(await main([ID, "media/put.mp4"], typed)).toBe(0);
    } finally {
      cwd.mockRestore();
    }
    expect(fs.readFileSync(path.join(dir, "media/put.mp4"), "utf8")).toBe("12345");
    expect(out[0]).toMatch(/^wrote media\/put\.mp4: /);
  });

  it.each([
    ["no arguments", []],
    ["no output", [ID]],
    ["an empty output", [ID, ""]],
    ["an id with no folder", ["put", "a.mp4"]],
    ["an id with capitals", ["Hash-map/put", "a.mp4"]],
    ["an id after other text", [`x ${ID}`, "a.mp4"]],
    ["an id before other text", [`${ID} x`, "a.mp4"]],
    ["an id with a trailing slash", [`${ID}/`, "a.mp4"]],
  ])("prints the usage and exits 1 given %s", async (_name, argv) => {
    const { deps, typed, out, err } = setUp();
    expect(await main(argv, typed)).toBe(1);
    expect(err).toEqual([USAGE]);
    expect(out).toEqual([]);
    expect(deps.bundle).not.toHaveBeenCalled();
  });

  it("accepts an id of several folders", async () => {
    const { typed, err } = setUp();
    // Not found, but not refused as a bad id: the usage line is for ids the figure rule rejects.
    expect(await main(["a/b/c", "a.mp4"], typed)).toBe(1);
    expect(err).toEqual(["a/b/c.trace.json: no trace at a/b/animations/c.trace.json"]);
  });

  it("names the figure when it has no trace", async () => {
    const { typed, err } = setUp();
    expect(await main(["hash-map/resize", "a.mp4"], typed)).toBe(1);
    expect(err).toEqual(["hash-map/resize.trace.json: no trace at hash-map/animations/resize.trace.json"]);
  });

  it("names the trace when it is invalid", async () => {
    const { site, typed, err } = setUp();
    fs.writeFileSync(path.join(site, "content/guides/hash-map/animations/put.trace.json"), JSON.stringify({ version: 2 }));
    expect(await main([ID, "a.mp4"], typed)).toBe(1);
    expect(err).toEqual([`${ID}.trace.json: version must be 1, found 2`]);
  });

  it("refuses a video over the length limit before rendering, and accepts one at the limit", async () => {
    const over = setUp({ frames: MAX_FRAMES + 1 });
    expect(await main([ID, path.join(tempDir("video-out"), "a.mp4")], over.typed)).toBe(1);
    expect(over.err).toEqual([`${ID}.trace.json: 13 steps need 59.0 s, over the limit`]);
    expect(over.deps.renderMedia).not.toHaveBeenCalled();

    const limit = setUp({ frames: MAX_FRAMES });
    expect(await main([ID, path.join(tempDir("video-out"), "a.mp4")], limit.typed)).toBe(0);
    expect(limit.out[0]).toContain(", 59.0 s, ");
  });

  it("defaults to this site, Remotion, the clock and the console", () => {
    expect(DEFAULTS).toEqual({
      site: path.resolve(import.meta.dirname, ".."),
      bundle,
      selectComposition,
      renderMedia,
      now: Date.now,
      log: console.log,
      error: console.error,
    });
  });
});
