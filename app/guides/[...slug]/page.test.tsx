// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { loadLibrary } from "../../../lib/content/guides";
import GuidePage, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

afterEach(cleanup);

const params = (...slug: string[]) => ({ params: Promise.resolve({ slug }) });

describe("a guide or series page", () => {
  it("is built for every series and guide of the real content, and for nothing else: the Lucene series, as there is no guide yet", () => {
    expect(generateStaticParams()).toEqual([{ slug: ["lucene"] }]);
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
