// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FIXTURES, latestGuide, type Library, loadLibrary } from "../lib/content/guides";
import { FIXTURE_GUIDES } from "../lib/figures/load";
import { HomeView } from "./HomeView";

afterEach(cleanup);

const fixtures = loadLibrary(FIXTURES);
const [first, second] = fixtures.series[0]!.parts;
const home = { headline: "A headline.", lead: "A lead sentence." };
const EMPTY: Library = { series: [], standalone: [], all: [], popular: [] };
const props = { home, library: fixtures, latest: first!, root: FIXTURE_GUIDES };

describe("HomeView", () => {
  it("opens with Michael: the headline as the h1 and the lead under it, in the hero", () => {
    const { container } = render(<HomeView {...props} />);
    const hero = container.querySelector(".hero")!;
    expect(hero.firstElementChild).toBe(screen.getByRole("heading", { level: 1, name: "A headline." }));
    expect(hero.querySelector("p")!.textContent).toBe("A lead sentence.");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("has the hero, then Latest guide, Popular on LinkedIn and Series, in that order", () => {
    const { container } = render(<HomeView {...props} />);
    expect(Array.from(container.firstElementChild!.children, (el) => el.className)).toEqual([
      "hero",
      "home-section",
      "home-section",
      "home-section",
    ]);
    const names = Array.from(container.querySelectorAll(":scope > div > section"), (el) => el.getAttribute("aria-label") ?? el.querySelector("h2")!.textContent);
    expect(names).toEqual(["Latest guide", "Popular on LinkedIn", "Series"]);
    expect(screen.getAllByRole("region").map((el) => el.getAttribute("aria-label") ?? el.getAttribute("aria-labelledby"))).toEqual([
      "Latest guide",
      "home-popular",
      "home-series",
    ]);
  });

  it("has no heading about a path, the career timeline the design dropped", () => {
    render(<HomeView {...props} />);
    for (const heading of screen.getAllByRole("heading")) expect(heading.textContent).not.toMatch(/path/i);
  });

  describe("the latest guide", () => {
    it("shows its kicker and its title, then its first figure with a link to read the part", () => {
      render(<HomeView {...props} />);
      const latest = screen.getByRole("region", { name: "Latest guide" });
      expect(latest.querySelector(".kicker")!.textContent).toBe("Latest · An example series · Part 1");
      expect(within(latest).getByRole("heading", { level: 2, name: "The first part of the example series" })).toBeTruthy();
      const figure = latest.querySelector("figure[data-figure]")!;
      expect(figure.id).toBe("put");
      const link = within(latest).getByRole("link", { name: "Read the part →" });
      expect(link.getAttribute("href")).toBe("/guides/example/first-part/");
      expect(figure.contains(link)).toBe(true);
      expect(within(latest).getAllByRole("link")).toHaveLength(1);
    });

    it("says Read the guide → for a guide in no series, and Guide in its kicker", () => {
      const alone = fixtures.standalone[0]!;
      render(<HomeView {...props} latest={{ ...alone, body: `![A figure](animations/put.svg)\n`, path: "example/first-part" }} />);
      const latest = screen.getByRole("region", { name: "Latest guide" });
      expect(latest.querySelector(".kicker")!.textContent).toBe("Latest · Guide");
      expect(within(latest).getByRole("link", { name: "Read the guide →" })).toBeTruthy();
    });

    it("shows the title and a link to read it when the guide has no figure, and no figure", () => {
      render(<HomeView {...props} latest={second!} />);
      const latest = screen.getByRole("region", { name: "Latest guide" });
      expect(latest.querySelector(".kicker")!.textContent).toBe("Latest · An example series · Part 2");
      expect(within(latest).getByRole("heading", { level: 2 }).textContent).toBe("The second part of the example series");
      expect(latest.querySelector("figure")).toBeNull();
      const link = within(latest).getByRole("link", { name: "Read the part →" });
      expect(link.getAttribute("href")).toBe("/guides/example/second-part/");
      expect(link.closest("p")!.className).toBe("more");
    });

    it("says Read the guide → for a guide with no figure and no series", () => {
      render(<HomeView {...props} latest={fixtures.standalone[0]!} />);
      expect(screen.getByRole("link", { name: "Read the guide →" }).getAttribute("href")).toBe("/guides/alone/");
    });

    it("is left out when there is no guide", () => {
      render(<HomeView {...props} latest={null} />);
      expect(screen.queryByRole("region", { name: "Latest guide" })).toBeNull();
      expect(screen.queryByText(/Latest/)).toBeNull();
    });

    it("takes the newest guide of the library", () => {
      expect(latestGuide(fixtures)).toBe(second);
    });

    it("links where hrefOf says, and names its figure after figurePrefix", () => {
      render(<HomeView {...props} hrefOf={() => "#here"} figurePrefix="home-" />);
      const latest = screen.getByRole("region", { name: "Latest guide" });
      expect(within(latest).getByRole("link", { name: "Read the part →" }).getAttribute("href")).toBe("#here");
      expect(latest.querySelector("figure[data-figure]")!.id).toBe("home-put");
    });
  });

  describe("popular", () => {
    it("is left out while popular.yaml is empty", () => {
      render(<HomeView {...props} library={{ ...fixtures, popular: [] }} />);
      expect(screen.queryByRole("region", { name: "Popular on LinkedIn" })).toBeNull();
      expect(screen.queryByText("Popular on LinkedIn")).toBeNull();
    });

    it("lists the guides popular.yaml names, in order, each linking to its page", () => {
      render(<HomeView {...props} />);
      const popular = screen.getByRole("region", { name: "Popular on LinkedIn" });
      expect(within(popular).getByRole("heading", { level: 2 }).className).toBe("kicker");
      const list = within(popular).getByRole("list");
      expect(list.className).toBe("popular");
      expect(Array.from(list.querySelectorAll("a"), (a) => [a.textContent, a.getAttribute("href")])).toEqual([
        ["A guide that stands alone", "/guides/alone/"],
        ["The first part of the example series", "/guides/example/first-part/"],
      ]);
    });

    it("links where hrefOf says", () => {
      render(<HomeView {...props} hrefOf={(g) => `#${g.path}`} />);
      const popular = screen.getByRole("region", { name: "Popular on LinkedIn" });
      expect(Array.from(popular.querySelectorAll("a"), (a) => a.getAttribute("href"))).toEqual(["#alone", "#example/first-part"]);
    });
  });

  describe("series", () => {
    it("shows each series as a card under a Series heading", () => {
      render(<HomeView {...props} />);
      const series = screen.getByRole("region", { name: "Series" });
      expect(within(series).getByRole("heading", { level: 2 }).className).toBe("kicker");
      const grid = series.querySelector(":scope > .series-grid")!;
      expect(Array.from(grid.children, (el) => el.className)).toEqual(["series-card"]);
      expect(within(series).getByRole("link", { name: "An example series" }).getAttribute("href")).toBe("/guides/example/");
      expect(series.textContent).toContain("2 parts published · in progress");
    });

    it("links each card where seriesHref says", () => {
      render(<HomeView {...props} seriesHref={() => "#series"} />);
      expect(screen.getByRole("link", { name: "An example series" }).getAttribute("href")).toBe("#series");
    });

    it("shows Lucene as in progress, first part coming, and says nothing of OpenSearch", () => {
      const lucene = loadLibrary();
      const { container } = render(<HomeView home={home} library={lucene} latest={null} root={FIXTURE_GUIDES} />);
      const series = screen.getByRole("region", { name: "Series" });
      expect(within(series).getByRole("link", { name: "The Definitive Guide to Lucene" })).toBeTruthy();
      expect(series.textContent).toContain("In progress, first part coming");
      expect(container.textContent).not.toMatch(/opensearch/i);
    });

    it("is left out when no series is declared", () => {
      render(<HomeView {...props} library={{ ...EMPTY, popular: [] }} latest={null} />);
      expect(screen.queryByRole("region")).toBeNull();
      expect(screen.queryByText("Series")).toBeNull();
    });
  });

  describe("shown inside another page", () => {
    it("moves every heading to h3, so the page keeps its one h1, and marks itself nested", () => {
      const { container } = render(<HomeView {...props} nested />);
      expect(container.firstElementChild!.hasAttribute("data-nested")).toBe(true);
      expect(screen.queryAllByRole("heading", { level: 1 })).toHaveLength(0);
      expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
      expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
        "A headline.",
        "The first part of the example series",
        "Popular on LinkedIn",
        "Series",
        "An example series",
      ]);
    });

    it("is not marked nested on its own page", () => {
      const { container } = render(<HomeView {...props} />);
      expect(container.firstElementChild!.hasAttribute("data-nested")).toBe(false);
    });
  });
});
