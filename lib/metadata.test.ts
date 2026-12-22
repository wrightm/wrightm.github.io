import { describe, expect, it } from "vitest";
import { FIXTURES, loadLibrary } from "./content/guides";
import { resolve } from "./content/routes";
import { alternatesFor, pageMetadata, routeMetadata } from "./metadata";

const library = loadLibrary(FIXTURES);
const part = library.all.find((g) => g.path === "example/first-part")!;

describe("alternatesFor", () => {
  it("is the page's own absolute address, with its trailing slash, and the feed", () => {
    expect(alternatesFor("/guides/")).toEqual({
      canonical: "https://wrightm.github.io/guides/",
      types: { "application/atom+xml": "https://wrightm.github.io/feed.xml" },
    });
    expect(alternatesFor("/").canonical).toBe("https://wrightm.github.io/");
  });
});

describe("pageMetadata", () => {
  const metadata = pageMetadata({ ...part, title: 'Tom & "Jerry" <b>' });

  it("titles the page with the raw title, which the framework escapes once", () => {
    expect(metadata.title).toBe('Tom & "Jerry" <b>');
    expect(metadata.description).toBe(part.summary);
  });

  it("gives the page its canonical address and a link to the feed", () => {
    expect(metadata.alternates).toEqual({
      canonical: "https://wrightm.github.io/guides/example/first-part/",
      types: { "application/atom+xml": "https://wrightm.github.io/feed.xml" },
    });
  });

  it("shares the guide as an article, with its share image at an absolute address", () => {
    expect(metadata.openGraph).toEqual({
      type: "article",
      title: 'Tom & "Jerry" <b>',
      description: part.summary,
      url: "https://wrightm.github.io/guides/example/first-part/",
      siteName: "Michael Wright",
      publishedTime: "2026-01-10",
      authors: ["Michael Wright"],
      images: [
        {
          url: "https://wrightm.github.io/og/example/first-part/image.png",
          width: 1200,
          height: 630,
          alt: 'Tom & "Jerry" <b>',
        },
      ],
    });
  });
});

describe("routeMetadata", () => {
  it("is a guide's page metadata", () => {
    const route = resolve(library, ["example", "first-part"])!;
    expect(routeMetadata(route)).toEqual(pageMetadata(part));
  });

  it("is a series' title, summary and address", () => {
    const route = resolve(library, ["example"])!;
    expect(routeMetadata(route)).toEqual({
      title: "An example series",
      description: "A series that exists only to show how the site lays out the parts of one.",
      alternates: alternatesFor("/guides/example/"),
    });
  });
});
