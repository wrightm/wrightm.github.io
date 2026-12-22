import { describe, expect, it } from "vitest";
import { FIXTURES, type Library, loadLibrary } from "./content/guides";
import { robotsRules, sitemapEntries } from "./crawlers";

const library = loadLibrary(FIXTURES);
const NONE: Library = { series: [], standalone: [], all: [], popular: [] };
const SITE = "https://wrightm.github.io";

describe("sitemapEntries", () => {
  it("lists the home page, the guides page and the about page, then each series, then each guide with its date", () => {
    expect(sitemapEntries(library)).toEqual([
      { url: `${SITE}/` },
      { url: `${SITE}/guides/` },
      { url: `${SITE}/about/` },
      { url: `${SITE}/guides/example/` },
      { url: `${SITE}/guides/example/second-part/`, lastModified: "2026-01-17" },
      { url: `${SITE}/guides/example/first-part/`, lastModified: "2026-01-10" },
      { url: `${SITE}/guides/alone/`, lastModified: "2026-01-03" },
    ]);
  });

  it("lists only the pages that are always there when there is no series and no guide", () => {
    expect(sitemapEntries(NONE).map((e) => e.url)).toEqual([`${SITE}/`, `${SITE}/guides/`, `${SITE}/about/`]);
  });

  it("never lists the kit", () => {
    expect(sitemapEntries(library).filter((e) => e.url.includes("/kit/"))).toEqual([]);
  });
});

describe("robotsRules", () => {
  it("allows everything but the kit, and names the sitemap", () => {
    expect(robotsRules()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/kit/" },
      sitemap: `${SITE}/sitemap.xml`,
    });
  });
});
