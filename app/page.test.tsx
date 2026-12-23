// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The page is loaded afresh inside each test, not once at the top of this file: its metadata is
// computed when it loads, so a fault there fails a named test instead of the whole file, and the
// mutation run, which re-runs only the tests that load a module, re-runs each of them.
beforeEach(() => vi.resetModules());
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
      "Senior Staff Software Engineer @ FanDuel. I used to search for the Higgs boson at CERN. Now I contribute to open source, build distributed systems and write guides you can step through.",
    );
  });

  it("shows the hash map as the latest guide, with its put figure and a link to read it", async () => {
    const { default: Home } = await load();
    render(<Home />);
    const latest = screen.getByRole("region", { name: "Latest guide" });
    expect(latest.querySelector(".kicker")!.textContent).toBe("Latest · Guide");
    expect(within(latest).getByRole("heading", { level: 2 }).textContent).toBe("Hash map: from a list of pairs to java.util.HashMap");
    const figures = Array.from(latest.querySelectorAll("figure[data-figure]"));
    expect(figures.map((f) => [f.id, f.getAttribute("data-steps")])).toEqual([["put", "13"]]);
    const link = within(latest).getByRole("link", { name: "Read the guide →" });
    expect(link.getAttribute("href")).toBe("/guides/hash-map/");
    expect(figures[0]!.contains(link)).toBe(true);
  });

  it("has no popular list while popular.yaml is empty, and shows the Lucene series coming", async () => {
    const { default: Home } = await load();
    render(<Home />);
    expect(screen.queryByRole("region", { name: "Popular on LinkedIn" })).toBeNull();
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
