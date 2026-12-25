// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The page is loaded afresh inside each test, not once at the top of this file: its metadata is
// computed when it loads, so a fault there fails a named test instead of the whole file, and the
// mutation run, which re-runs only the tests that load a module, re-runs each of them.
beforeEach(() => vi.resetModules());
const load = () => import("./page");

afterEach(cleanup);

describe("the guides page", () => {
  it("has Guides as its one h1, in its main content", async () => {
    const { default: Guides } = await load();
    render(<Guides />);
    const heading = screen.getByRole("heading", { level: 1, name: "Guides" });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("main").contains(heading)).toBe(true);
  });

  it("has no standalone guides region, as there is no guide yet", async () => {
    const { default: Guides } = await load();
    render(<Guides />);
    expect(screen.queryByRole("region", { name: "Standalone guides" })).toBeNull();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("lists the site's one series as a card linking to its page, and nothing else", async () => {
    const { default: Guides } = await load();
    render(<Guides />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Series"]);
    const series = screen.getByRole("region", { name: "Series" });
    const link = within(series).getByRole("link", { name: "The Definitive Guide to Lucene" });
    expect(link.getAttribute("href")).toBe("/guides/lucene/");
    expect(series.textContent).toContain("In progress, first part coming");
  });

  it("is titled Guides", async () => {
    expect((await load()).metadata).toEqual({
      title: "Guides",
      alternates: {
        canonical: "https://wrightm.github.io/guides/",
        types: { "application/atom+xml": "https://wrightm.github.io/feed.xml" },
      },
    });
  });
});
