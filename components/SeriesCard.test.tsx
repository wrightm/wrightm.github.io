// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FIXTURES, type Library, loadLibrary } from "../lib/content/guides";
import { SeriesCard, seriesStatus } from "./SeriesCard";

afterEach(cleanup);

const example = loadLibrary(FIXTURES).series[0]!;
const empty: Library["series"][number] = { slug: "lucene", title: "The Definitive Guide to Lucene", summary: "About it.", parts: [] };
const one: Library["series"][number] = { ...example, parts: example.parts.slice(0, 1) };

describe("seriesStatus", () => {
  it("says the first part is coming when none is published", () => {
    expect(seriesStatus(empty)).toBe("In progress, first part coming");
  });

  it("counts the parts published", () => {
    expect(seriesStatus(example)).toBe("2 parts published · in progress");
    expect(seriesStatus(one)).toBe("1 part published · in progress");
  });
});

describe("SeriesCard", () => {
  it("is a card with the series' title as an h3 linking to its page, and its status under it", () => {
    const { container } = render(<SeriesCard series={empty} />);
    const card = container.firstElementChild!;
    expect(card.className).toBe("series-card");
    const heading = screen.getByRole("heading", { level: 3, name: "The Definitive Guide to Lucene" });
    expect(card.contains(heading)).toBe(true);
    expect(screen.getByRole("link", { name: "The Definitive Guide to Lucene" }).getAttribute("href")).toBe("/guides/lucene/");
    expect(heading.contains(screen.getByRole("link"))).toBe(true);
    expect(card.querySelector("p")!.textContent).toBe("In progress, first part coming");
    expect(Array.from(card.children, (el) => el.tagName)).toEqual(["H3", "P"]);
  });

  it("says how many parts are published for a series with parts", () => {
    const { container } = render(<SeriesCard series={example} />);
    expect(container.querySelector("p")!.textContent).toBe("2 parts published · in progress");
    expect(screen.getByRole("link", { name: "An example series" }).getAttribute("href")).toBe("/guides/example/");
  });

  it("links where the caller says, for a page that cannot link to the series' own page", () => {
    render(<SeriesCard series={example} href="#kit-a-part-page" />);
    expect(screen.getByRole("link", { name: "An example series" }).getAttribute("href")).toBe("#kit-a-part-page");
  });
});
