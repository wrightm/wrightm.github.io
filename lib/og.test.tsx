import fs from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { FIXTURES, type Library, loadLibrary } from "./content/guides";
import { FONT, NEWSREADER, OG_SIZE, OgCard, ogImagePath, ogParams, ogResponse, titleSize } from "./og";
import { TOKENS } from "./tokens";

const library = loadLibrary(FIXTURES);
const first = library.all.find((g) => g.path === "example/first-part")!;
const NONE: Library = { series: [], standalone: [], all: [], popular: [] };

type Node = ReactElement<{ style: Record<string, unknown>; children: unknown }>;

describe("ogImagePath", () => {
  it("is /og/<path>/image.png, whether the guide is in a series or not", () => {
    expect(ogImagePath(first)).toBe("/og/example/first-part/image.png");
    expect(ogImagePath(library.standalone[0]!)).toBe("/og/alone/image.png");
  });
});

describe("ogParams", () => {
  it("has one entry for each guide, the guide's folders then image.png, newest first", () => {
    expect(ogParams(library)).toEqual([
      { slug: ["example", "second-part", "image.png"] },
      { slug: ["example", "first-part", "image.png"] },
      { slug: ["alone", "image.png"] },
    ]);
  });

  it("has none when there is no guide", () => {
    expect(ogParams(NONE)).toEqual([]);
  });
});

describe("titleSize", () => {
  it.each([
    ["", 80],
    ["x".repeat(40), 80],
    ["x".repeat(41), 64],
    ["x".repeat(80), 64],
    ["x".repeat(81), 52],
  ])("sets a title of %j characters at %i pixels", (title, size) => {
    expect(titleSize(title)).toBe(size);
  });
});

describe("OgCard", () => {
  // Built inside each test, so a fault in OgCard fails a named test.
  const built = () => {
    const card = OgCard({ title: "A title", kicker: "A kicker" }) as Node;
    const [kicker, title, name] = card.props.children as Node[];
    return { card, kicker, title, name };
  };

  it("is a column on the page background in Newsreader, with an accent rule down its left edge", () => {
    const { card } = built();
    expect(card.props.style).toEqual({
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      width: "100%",
      height: "100%",
      padding: "72px 80px",
      background: TOKENS.bg,
      color: TOKENS.text,
      fontFamily: "Newsreader",
      borderLeft: `16px solid ${TOKENS.accent}`,
    });
  });

  it("has the kicker in the accent, capitals, then the title in the text colour, then the site name", () => {
    const { kicker, title, name } = built();
    expect(kicker!.props.children).toBe("A kicker");
    expect(kicker!.props.style).toEqual({
      display: "flex",
      fontSize: 30,
      fontWeight: 500,
      letterSpacing: "0.09em",
      textTransform: "uppercase",
      color: TOKENS.accent,
    });
    expect(title!.props.children).toBe("A title");
    expect(title!.props.style).toEqual({
      display: "flex",
      fontSize: 80,
      fontWeight: 500,
      lineHeight: 1.12,
      letterSpacing: "-0.015em",
      color: TOKENS.text,
    });
    expect(name!.props.children).toBe("Michael Wright");
    expect(name!.props.style).toEqual({ display: "flex", fontSize: 32, color: TOKENS.text });
  });

  it("sets a long title smaller", () => {
    const long = OgCard({ title: "x".repeat(60), kicker: "k" }) as Node;
    expect((long.props.children as Node[])[1]!.props.style.fontSize).toBe(64);
  });
});

describe("the font", () => {
  it("is Newsreader at weight 500, normal style, and the card is set in it by that name", () => {
    expect(FONT).toEqual({ name: "Newsreader", weight: 500, style: "normal" });
  });

  it("is Newsreader's weight 500 from the font package, as a .woff file, which the renderer can read (not .woff2)", () => {
    expect(NEWSREADER).toBe(
      path.join(process.cwd(), "node_modules", "@fontsource", "newsreader", "files", "newsreader-latin-500-normal.woff"),
    );
    expect(fs.readFileSync(NEWSREADER).subarray(0, 4).toString("latin1")).toBe("wOFF");
  });
});

describe("ogResponse", () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const bytes = async (response: Response) => Buffer.from(await response.arrayBuffer());

  it("is 1200 by 630, the size a link card is shown at", () => {
    expect(OG_SIZE).toEqual({ width: 1200, height: 630 });
  });

  it("draws a PNG of that size for a guide, from the slug its params name", async () => {
    const response = await ogResponse(["example", "first-part", "image.png"], library);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const png = await bytes(response);
    expect(png.subarray(0, 8).equals(PNG)).toBe(true);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });

  it("draws every guide the params name", async () => {
    for (const { slug } of ogParams(library)) {
      const response = await ogResponse(slug, library);
      expect(response.status, slug.join("/")).toBe(200);
      expect((await bytes(response)).subarray(0, 8).equals(PNG)).toBe(true);
    }
  });

  it("draws the card in the font it is given: a different font gives different bytes", async () => {
    const plex = path.join(process.cwd(), "node_modules", "@fontsource", "ibm-plex-sans", "files", "ibm-plex-sans-latin-400-normal.woff");
    const own = await bytes(await ogResponse(["example", "first-part", "image.png"], library));
    const other = await bytes(await ogResponse(["example", "first-part", "image.png"], library, plex));
    expect(other.equals(own)).toBe(false);
  });

  it("fails when the font file cannot be read", async () => {
    await expect(ogResponse(["alone", "image.png"], library, "no-such-font.woff")).rejects.toThrow(/no-such-font/);
  });

  it("is 404 for a slug that names no guide, a series, or a guide without the file name", async () => {
    for (const slug of [["nope", "image.png"], ["example", "image.png"], ["alone"], ["alone", "other.png"], ["example", "first-part"]]) {
      const response = await ogResponse(slug, library);
      expect(response.status, slug.join("/")).toBe(404);
      expect(await response.text()).toBe("Not found");
    }
  });

  it("is 404 for every slug when there is no guide", async () => {
    expect((await ogResponse(["alone", "image.png"], NONE)).status).toBe(404);
  });
});
