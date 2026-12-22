import { describe, expect, it } from "vitest";
import { FIXTURES, type Guide, type Library, loadLibrary } from "./guides";
import { kickerOf, metaLine, mistakeLink, resolve, routes, staticParams, titleOf } from "./routes";

const fixtures = loadLibrary(FIXTURES);
const site = loadLibrary();
const at = (path: string) => fixtures.all.find((g) => g.path === path)!;

/** A guide with the given fields, and plain values for the rest. */
const guide = (fields: Partial<Guide> = {}): Guide => ({
  title: "A title",
  summary: "A summary.",
  date: "2026-01-01",
  tags: [],
  path: "a-title",
  url: "/guides/a-title/",
  body: "",
  minutes: 1,
  figures: 0,
  ...fields,
});

const EMPTY: Library = { series: [], standalone: [], all: [], popular: [] };

describe("routes", () => {
  it("gives the real content two pages: the Lucene series, then the hash map guide", () => {
    expect(routes(site).map((r) => r.slug.join("/"))).toEqual(["lucene", "hash-map"]);
    expect(routes(site)[0]!.route).toEqual({ kind: "series", series: site.series[0] });
    expect(routes(site)[1]!.route).toEqual({ kind: "guide", guide: site.all[0] });
  });

  it("gives each series a page, then each guide one at its path, series parts and standalone guides alike", () => {
    expect(routes(fixtures).map((r) => r.slug)).toEqual([
      ["example"],
      ["example", "second-part"],
      ["example", "first-part"],
      ["alone"],
    ]);
    expect(routes(fixtures)[1]!.route).toEqual({ kind: "guide", guide: at("example/second-part") });
  });
});

describe("resolve", () => {
  it("finds the series or the guide a slug names", () => {
    expect(resolve(site, ["lucene"])).toEqual({ kind: "series", series: site.series[0] });
    expect(resolve(site, ["hash-map"])).toEqual({ kind: "guide", guide: site.all[0] });
    expect(resolve(fixtures, ["example", "first-part"])).toEqual({ kind: "guide", guide: at("example/first-part") });
    expect(resolve(fixtures, ["alone"])).toEqual({ kind: "guide", guide: at("alone") });
  });

  it("is null for a slug that names nothing, or names a guide only in part", () => {
    expect(resolve(site, ["nope"])).toBeNull();
    expect(resolve(fixtures, ["first-part"])).toBeNull();
    expect(resolve(fixtures, ["example", "first-part", "more"])).toBeNull();
    expect(resolve(fixtures, [])).toBeNull();
  });
});

describe("staticParams", () => {
  it("is one slug for each route", () => {
    expect(staticParams(site)).toEqual([{ slug: ["lucene"] }, { slug: ["hash-map"] }]);
    expect(staticParams(fixtures)).toHaveLength(4);
  });

  it("fails with a clear message when there is nothing to build, since a static export cannot build a route with no page", () => {
    expect(() => staticParams(EMPTY)).toThrow(
      "content/: no series and no guide, so /guides/[...slug]/ has no page to build. Declare a series in series.yaml or add a guide.",
    );
  });
});

describe("titleOf", () => {
  it("is the series' title or the guide's", () => {
    expect(titleOf({ kind: "series", series: site.series[0]! })).toBe("The Definitive Guide to Lucene");
    expect(titleOf({ kind: "guide", guide: at("alone") })).toBe("A guide that stands alone");
  });
});

describe("kickerOf", () => {
  it("names the series and the part for a part of a series", () => {
    expect(kickerOf(at("example/first-part"), fixtures)).toBe("An example series · Part 1");
    expect(kickerOf(at("example/second-part"), fixtures)).toBe("An example series · Part 2");
  });

  it("is Guide for a guide in no series", () => {
    expect(kickerOf(at("alone"), fixtures)).toBe("Guide");
  });
});

describe("metaLine", () => {
  it("is the author, the reading time and how many figures there are to step through", () => {
    expect(metaLine(guide({ minutes: 12, figures: 4 }))).toBe("Michael Wright · 12 minute read · 4 figures to step through");
  });

  it("says one figure in the singular", () => {
    expect(metaLine(guide({ minutes: 1, figures: 1 }))).toBe("Michael Wright · 1 minute read · 1 figure to step through");
  });

  it("leaves out the figures when there are none", () => {
    expect(metaLine(guide({ minutes: 1, figures: 0 }))).toBe("Michael Wright · 1 minute read");
  });

  it("reads the fixture part's numbers", () => {
    expect(metaLine(at("example/first-part"))).toBe("Michael Wright · 1 minute read · 1 figure to step through");
  });
});

describe("mistakeLink", () => {
  it("opens a new issue on the site's repository titled for the guide", () => {
    expect(mistakeLink(guide({ title: "The inverted index" }))).toBe(
      "https://github.com/wrightm/wrightm.github.io/issues/new?title=Mistake%20in%3A%20The%20inverted%20index",
    );
  });

  it("encodes a title with & and # so neither ends the title early", () => {
    const link = mistakeLink(guide({ title: "Maps & sets: part #2?" }));
    expect(link).toBe(
      "https://github.com/wrightm/wrightm.github.io/issues/new?title=Mistake%20in%3A%20Maps%20%26%20sets%3A%20part%20%232%3F",
    );
    expect(new URL(link).searchParams.get("title")).toBe("Mistake in: Maps & sets: part #2?");
    expect(new URL(link).hash).toBe("");
  });
});
