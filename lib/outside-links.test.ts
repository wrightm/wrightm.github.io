import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tempDir, writeFiles } from "../test/temp";
import { outsideLinks } from "./outside-links";

const page = (...hrefs: string[]) => `<html><body>${hrefs.map((href) => `<a href="${href}">x</a>`).join("")}</body></html>`;

function site(files: Record<string, string>): string {
  const dir = tempDir("outside-links");
  writeFiles(dir, files);
  return dir;
}

afterEach(() => vi.restoreAllMocks());

describe("outsideLinks", () => {
  it("lists each link to another site with the pages that carry it", () => {
    const dir = site({
      "index.html": page("https://github.com/wrightm", "https://openjdk.org/jeps/180"),
      "about/index.html": page("https://github.com/wrightm"),
    });
    expect(outsideLinks(dir)).toEqual([
      { url: "https://github.com/wrightm", pages: ["about/index.html", "index.html"] },
      { url: "https://openjdk.org/jeps/180", pages: ["index.html"] },
    ]);
  });

  it("skips the site's own links, relative links, fragments and addresses that are not http or https", () => {
    const dir = site({
      "index.html": page(
        "https://wrightm.github.io/about/",
        "/guides/",
        "about/",
        "#top",
        "mailto:me@example.com",
        "ftp://example.com/file",
        "javascript:void(0)",
        "http://",
        "https://example.org/kept",
      ),
    });
    expect(outsideLinks(dir)).toEqual([{ url: "https://example.org/kept", pages: ["index.html"] }]);
  });

  it("treats a host that only starts with the site's name as another site", () => {
    const dir = site({ "index.html": page("https://wrightm.github.io.example.com/x", "http://wrightm.github.io/") });
    expect(outsideLinks(dir).map((link) => link.url)).toEqual(["http://wrightm.github.io/", "https://wrightm.github.io.example.com/x"]);
  });

  it("merges a link repeated on a page and links that differ only by their fragment", () => {
    const dir = site({ "index.html": page("https://example.org/a", "https://example.org/a", "https://example.org/a#part") });
    expect(outsideLinks(dir)).toEqual([{ url: "https://example.org/a", pages: ["index.html"] }]);
  });

  it("reads single-quoted attributes and decodes &amp; in an address", () => {
    const dir = site({ "index.html": `<a href='https://example.org/?a=1&amp;b=2'>x</a>` });
    expect(outsideLinks(dir)).toEqual([{ url: "https://example.org/?a=1&b=2", pages: ["index.html"] }]);
  });

  it("reads only HTML pages, in any folder, and names them from the folder given", () => {
    const dir = site({
      "feed.xml": page("https://example.org/feed"),
      "_next/static/chunk.js": `href="https://example.org/script"`,
      "guides/hash-map/index.html": page("https://example.org/deep"),
    });
    expect(outsideLinks(dir)).toEqual([{ url: "https://example.org/deep", pages: ["guides/hash-map/index.html"] }]);
  });

  it("sorts the links and their pages whatever order the folders list them in", () => {
    const dir = site({
      "b.html": page("https://example.org/z", "https://example.org/a"),
      "a.html": page("https://example.org/z"),
      "c/index.html": page("https://example.org/a"),
    });
    const real = fs.readdirSync;
    vi.spyOn(fs, "readdirSync").mockImplementation(((...args: Parameters<typeof real>) => (real(...args) as unknown[]).reverse()) as typeof real);
    expect(outsideLinks(dir)).toEqual([
      { url: "https://example.org/a", pages: ["b.html", "c/index.html"] },
      { url: "https://example.org/z", pages: ["a.html", "b.html"] },
    ]);
  });

  it("returns nothing for a site with no outside links", () => {
    expect(outsideLinks(site({ "index.html": page("/about/") }))).toEqual([]);
  });

  it("fails when the folder does not exist, so a missing build is not read as no links", () => {
    expect(() => outsideLinks(path.join(tempDir("outside-links"), "missing"))).toThrow(/ENOENT/);
  });
});
