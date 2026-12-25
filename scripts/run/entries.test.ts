import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

// Each entry hands its script's defaults to its main. The main is replaced, so nothing here serves.
const calls: unknown[][] = [];
const fake = (code: unknown) => ({ DEFAULTS: { marker: code }, main: (...args: unknown[]) => (calls.push(args), code) });
vi.mock("../serve", () => fake("server"));
vi.mock("../render-stills", () => fake(4));
vi.mock("../check-outside-links", () => ({ ...fake(3), main: async (...args: unknown[]) => (calls.push(args), 3) }));
vi.mock("../render-video", () => ({ ...fake(7), main: async (...args: unknown[]) => (calls.push(args), 7) }));

afterEach(() => {
  process.exitCode = undefined;
  calls.length = 0;
});

describe("script entries", () => {
  it("serve starts main and leaves the exit code alone", async () => {
    await import("./serve");
    expect(calls).toEqual([[{ marker: "server" }]]);
    expect(process.exitCode).toBeUndefined();
  });

  it("render-stills exits with main's code", async () => {
    await import("./render-stills");
    expect(calls).toEqual([[{ marker: 4 }]]);
    expect(process.exitCode).toBe(4);
  });

  it("render-video passes the arguments after the script and exits with main's code", async () => {
    const argv = process.argv;
    process.argv = ["node", "render-video.ts", "hash-map/put", "put.mp4"];
    try {
      await import("./render-video");
    } finally {
      process.argv = argv;
    }
    expect(calls).toEqual([[["hash-map/put", "put.mp4"], { marker: 7 }]]);
    expect(process.exitCode).toBe(7);
  });

  it("check-outside-links exits with main's code", async () => {
    await import("./check-outside-links");
    expect(calls).toEqual([[{ marker: 3 }]]);
    expect(process.exitCode).toBe(3);
  });

  it("each script is run from package.json by its entry", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts.video).toBe("tsx scripts/run/render-video.ts");
    expect(pkg.scripts["links:outside"]).toBe("tsx scripts/run/check-outside-links.ts");
    expect(pkg.scripts.stills).toBe("tsx scripts/run/render-stills.ts");
  });
});
