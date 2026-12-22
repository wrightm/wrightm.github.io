// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

// The page is loaded inside each test, not at the top of this file: its metadata is computed when
// it loads, so a fault there fails a named test instead of the whole file.
const load = () => import("./page");

afterEach(cleanup);

describe("the homepage", () => {
  it("is Michael's headline as its one h1, in its main content, which is the wide column", async () => {
    const { default: Home } = await load();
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

  it("has, while no guide is published, no latest guide and no popular list, and shows the Lucene series coming", async () => {
    const { default: Home } = await load();
    render(<Home />);
    expect(screen.queryByRole("region", { name: "Latest guide" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Popular on LinkedIn" })).toBeNull();
    expect(screen.queryByRole("figure")).toBeNull();
    const series = screen.getByRole("region", { name: "Series" });
    expect(within(series).getByRole("link", { name: "The Definitive Guide to Lucene" }).getAttribute("href")).toBe("/guides/lucene/");
    expect(series.textContent).toContain("In progress, first part coming");
    expect(screen.getByRole("main").textContent).not.toMatch(/opensearch/i);
  });

  it("names its own address, with the feed, so that a search engine knows which page this is", async () => {
    expect((await load()).metadata).toEqual({
      alternates: {
        canonical: "https://wrightm.github.io/",
        types: { "application/atom+xml": "https://wrightm.github.io/feed.xml" },
      },
    });
  });
});
