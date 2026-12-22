// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FIXTURES, type Guide, type Library, loadLibrary } from "../lib/content/guides";
import { GuidesIndex } from "./GuidesIndex";

afterEach(cleanup);

const fixtures = loadLibrary(FIXTURES);
const alone = fixtures.standalone[0]!;
const newer: Guide = { ...alone, title: "A newer guide", path: "newer", url: "/guides/newer/", date: "2026-02-01" };

describe("GuidesIndex", () => {
  it("is the main content, with Guides as its one h1", () => {
    render(<GuidesIndex library={fixtures} />);
    const main = screen.getByRole("main");
    expect(main.className).toBe("wrap");
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Guides"]);
    expect(main.contains(screen.getByRole("heading", { level: 1 }))).toBe(true);
    // The h1 sits in the same head as a series page's title, so the space above both is one rule.
    const head = main.firstElementChild!;
    expect(`${head.tagName}.${head.className}`).toBe("HEADER.art-head");
    expect(Array.from(head.children, (el) => el.tagName)).toEqual(["H1"]);
  });

  it("lists each series as a card first, then the standalone guides", () => {
    render(<GuidesIndex library={fixtures} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Series", "Standalone guides"]);
    const series = screen.getByRole("region", { name: "Series" });
    const grid = series.querySelector(":scope > .series-grid")!;
    expect(Array.from(grid.children, (el) => el.className)).toEqual(["series-card"]);
    expect(within(series).getByRole("link", { name: "An example series" }).getAttribute("href")).toBe("/guides/example/");
    expect(series.textContent).toContain("2 parts published · in progress");
  });

  it("gives each standalone guide its title, linking to it, and its summary, newest first as the library has them", () => {
    render(<GuidesIndex library={{ ...fixtures, standalone: [newer, alone] }} />);
    const list = within(screen.getByRole("region", { name: "Standalone guides" })).getByRole("list");
    expect(list.className).toBe("guide-list");
    const items = Array.from(list.children);
    expect(items.map((li) => [li.querySelector("a")!.textContent, li.querySelector("a")!.getAttribute("href")])).toEqual([
      ["A newer guide", "/guides/newer/"],
      ["A guide that stands alone", "/guides/alone/"],
    ]);
    expect(items.map((li) => li.querySelector("p")!.textContent)).toEqual([alone.summary, alone.summary]);
  });

  it("shows no heading for a list that is empty", () => {
    const empty: Library = { series: [], standalone: [], all: [], popular: [] };
    render(<GuidesIndex library={{ ...fixtures, standalone: [] }} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Series"]);
    cleanup();
    render(<GuidesIndex library={{ ...fixtures, series: [] }} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Standalone guides"]);
    cleanup();
    render(<GuidesIndex library={empty} />);
    expect(screen.queryAllByRole("heading", { level: 2 })).toEqual([]);
    expect(screen.queryAllByRole("region")).toEqual([]);
  });
});
