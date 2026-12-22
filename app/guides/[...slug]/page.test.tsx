// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { loadLibrary } from "../../../lib/content/guides";
import GuidePage, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

afterEach(cleanup);

const params = (...slug: string[]) => ({ params: Promise.resolve({ slug }) });

describe("a guide or series page", () => {
  it("is built for every series and guide of the real content, and for nothing else", () => {
    expect(generateStaticParams()).toEqual([{ slug: ["lucene"] }, { slug: ["hash-map"] }]);
    expect(dynamicParams).toBe(false);
  });

  it("is titled by what it shows, and untitled for a slug that names nothing", async () => {
    expect(await generateMetadata(params("lucene"))).toEqual({
      title: "The Definitive Guide to Lucene",
      description: loadLibrary().series[0]!.summary,
      alternates: {
        canonical: "https://wrightm.github.io/guides/lucene/",
        types: { "application/atom+xml": "https://wrightm.github.io/feed.xml" },
      },
    });
    expect(await generateMetadata(params("nope"))).toEqual({});
  });

  it("for the hash map is titled by the guide, with its own address and its share image", async () => {
    const metadata = await generateMetadata(params("hash-map"));
    expect(metadata.title).toBe("Hash map: from a list of pairs to java.util.HashMap");
    expect(metadata.alternates!.canonical).toBe("https://wrightm.github.io/guides/hash-map/");
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-11-18",
      images: [{ url: "https://wrightm.github.io/og/hash-map/image.png", width: 1200, height: 630 }],
    });
  });

  it("for the hash map shows the guide: its title, its three figures, its diagram, and its links on GitHub at the commit its figures came from", async () => {
    const { container } = render(await GuidePage(params("hash-map")));
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Hash map: from a list of pairs to java.util.HashMap",
    ]);
    expect(container.querySelector(".kicker")!.textContent).toBe("Guide");
    const figures = Array.from(container.querySelectorAll("figure[data-figure]"), (f) => [f.id, f.getAttribute("data-steps")]);
    expect(figures).toEqual([["put", "13"], ["resize", "43"], ["high-bits", "32"]]);
    expect(container.querySelectorAll("pre.mermaid-source")).toHaveLength(1);
    const { commit } = JSON.parse(fs.readFileSync(path.join(process.cwd(), "content/guides/hash-map/provenance.json"), "utf8"));
    expect(
      Array.from(container.querySelectorAll<HTMLAnchorElement>("a[href]"), (a) => a.getAttribute("href")!).find(
        (href) => href.endsWith("/ChainedHashMap.java"),
      ),
    ).toBe(`https://github.com/wrightm/dsa-and-system-design-patterns/blob/${commit}/data-structures/src/main/java/learn/ds/hashmap/ChainedHashMap.java`);
    const json = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(json).toMatchObject({ "@type": "Article", headline: "Hash map: from a list of pairs to java.util.HashMap" });
  });

  it("for the Lucene series shows its title, its summary, and that no part has been published yet", async () => {
    render(await GuidePage(params("lucene")));
    const lucene = loadLibrary().series.find((s) => s.slug === "lucene")!;
    expect(screen.getByRole("main").className).toBe("wrap");
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([lucene.title]);
    expect(screen.getByText(lucene.summary)).toBeTruthy();
    expect(screen.getByText("No part has been published yet.")).toBeTruthy();
  });

  it("is not found for a slug that names nothing", async () => {
    await expect(GuidePage(params("nope"))).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});
