// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home, { metadata } from "./page";

afterEach(cleanup);

describe("the homepage", () => {
  it("is Michael's headline as its one h1, in its main content, which is the wide column", () => {
    render(<Home />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Physicist turned engineer. I take hard systems apart and show how they work.",
    ]);
    const main = screen.getByRole("main");
    expect(main.className).toBe("wide");
    expect(main.contains(screen.getByRole("heading", { level: 1 }))).toBe(true);
    expect(main.querySelector(".hero p")!.textContent).toBe(
      "Senior Staff Software Engineer in Los Angeles. I used to search for the Higgs boson at CERN. Now I build search, and write guides you can step through.",
    );
  });

  it("has, while no guide is published, no latest guide and no popular list, and shows the Lucene series coming", () => {
    render(<Home />);
    expect(screen.queryByRole("region", { name: "Latest guide" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Popular on LinkedIn" })).toBeNull();
    expect(screen.queryByRole("figure")).toBeNull();
    const series = screen.getByRole("region", { name: "Series" });
    expect(within(series).getByRole("link", { name: "The Definitive Guide to Lucene" }).getAttribute("href")).toBe("/guides/lucene/");
    expect(series.textContent).toContain("In progress, first part coming");
    expect(screen.getByRole("main").textContent).not.toMatch(/opensearch/i);
  });

  it("names its own address, with the feed, so that a search engine knows which page this is", () => {
    expect(metadata).toEqual({
      alternates: {
        canonical: "https://wrightm.github.io/",
        types: { "application/atom+xml": "https://wrightm.github.io/feed.xml" },
      },
    });
  });
});
