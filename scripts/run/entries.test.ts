import { afterEach, describe, expect, it, vi } from "vitest";

// Each entry hands its script's defaults to its main. The main is replaced, so nothing here serves.
const calls: unknown[][] = [];
const fake = (code: unknown) => ({ DEFAULTS: { marker: code }, main: (...args: unknown[]) => (calls.push(args), code) });
vi.mock("../serve", () => fake("server"));
vi.mock("../render-stills", () => fake(4));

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
});
