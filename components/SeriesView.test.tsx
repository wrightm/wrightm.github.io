// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FIXTURES, loadLibrary } from "../lib/content/guides";
import { SeriesView } from "./SeriesView";

afterEach(cleanup);

const lucene = loadLibrary().series.find((s) => s.slug === "lucene")!;
const example = loadLibrary(FIXTURES).series[0]!;

describe("SeriesView", () => {
  it("heads the page with the kicker Series, the series' title as the h1 and its summary", () => {
    const { container } = render(<SeriesView series={lucene} />);
    const head = container.querySelector(".art-head")!;
    expect(Array.from(head.children, (el) => `${el.tagName}.${el.className}`)).toEqual(["P.kicker", "H1.", "P.lede"]);
    expect(head.querySelector(".kicker")!.textContent).toBe("Series");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("The Definitive Guide to Lucene");
    expect(head.querySelector(".lede")!.textContent).toBe(lucene.summary);
  });

  it("says no part has been published yet when there is none, and lists nothing", () => {
    const { container } = render(<SeriesView series={lucene} />);
    expect(container.querySelector(".art-head + p")!.textContent).toBe("No part has been published yet.");
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("lists the parts in order, each numbered by its part, linking to it, with its summary", () => {
    const { container } = render(<SeriesView series={example} />);
    expect(container.textContent).not.toContain("No part has been published yet.");
    const list = screen.getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(list.className).toBe("parts");
    const items = Array.from(list.querySelectorAll(":scope > li")) as HTMLLIElement[];
    expect(items.map((li) => li.value)).toEqual([1, 2]);
    expect(items.map((li) => [li.querySelector("a")!.textContent, li.querySelector("a")!.getAttribute("href")])).toEqual([
      ["The first part of the example series", "/guides/example/first-part/"],
      ["The second part of the example series", "/guides/example/second-part/"],
    ]);
    expect(items.map((li) => li.querySelector("p")!.textContent)).toEqual([
      "The first of two fixture parts, with one figure that steps.",
      "The second of two fixture parts, with no figure.",
    ]);
  });
});
