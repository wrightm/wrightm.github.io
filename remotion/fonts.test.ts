import fs from "node:fs";
import path from "node:path";
import type { LoadFontOptions } from "@remotion/fonts";
import { describe, expect, it, vi } from "vitest";
import { FONT } from "../lib/tokens";
import { FACES, loadFonts } from "./fonts";

describe("the video's fonts", () => {
  it("covers the weights the video draws in, for the three families of the site's stacks", () => {
    expect(FACES.map(({ family, weight }) => `${family} ${weight}`)).toEqual([
      "Newsreader 400",
      "Newsreader 600",
      "IBM Plex Sans 400",
      "IBM Plex Mono 400",
      "IBM Plex Mono 700",
    ]);
    // Each family is the first name in its stack, so a loaded face is the one the stack asks for.
    const first = (stack: string) => stack.split(",")[0]!.replaceAll('"', "");
    expect([...new Set(FACES.map((face) => face.family))]).toEqual([FONT.serif, FONT.sans, FONT.mono].map(first));
  });

  it("points each face at its woff2 file from the font packages", () => {
    for (const { family, weight, url } of FACES) {
      const slug = family.toLowerCase().replaceAll(" ", "-");
      expect(url).toMatch(new RegExp(`/@fontsource/${slug}/files/${slug}-latin-${weight}-normal\\.woff2$`));
      // Vite serves a file inside the project from the project's root and one outside it (Stryker's
      // sandbox links node_modules) as /@fs/<absolute path>.
      const file = url.startsWith("/@fs/") ? url.slice("/@fs".length) : path.join(process.cwd(), url);
      expect(fs.existsSync(file), url).toBe(true);
    }
  });

  it("loads every face, normal style and woff2, and finishes when the last does", async () => {
    const load = vi.fn(async (_options: LoadFontOptions) => {});
    await loadFonts(load);
    expect(load.mock.calls.map(([options]) => options)).toEqual(
      FACES.map((face) => ({ ...face, style: "normal", format: "woff2" })),
    );
  });

  it("fails when a face cannot be loaded", async () => {
    const load = vi.fn(async ({ weight }: LoadFontOptions) => {
      if (weight === "600") throw new Error("no such font");
    });
    await expect(loadFonts(load)).rejects.toThrow("no such font");
  });
});
