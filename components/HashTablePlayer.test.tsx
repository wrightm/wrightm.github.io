// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FigureMeta } from "../lib/figures/registry";
import { type HashTableData, type HashTableStep, HashTablePlayer } from "./HashTablePlayer";

const state = (size: number) => ({
  capacity: 2,
  size,
  threshold: 1,
  buckets: [[], size === 0 ? [] : [{ id: "k:a", key: "a" }]],
  focus: null,
  pipeline: null,
});
const excerpt = { file: "Map.java", line: 2, start: 1, lines: ["one", "two", "three"] };

const meta = (more: Partial<FigureMeta> = {}): FigureMeta => ({ name: "put", title: "Put", excerpts: {}, ...more });
const dataOf = (...steps: HashTableStep[]): HashTableData => ({ layout: "chains", steps });

function play(data: HashTableData, more: Partial<FigureMeta> = {}) {
  return render(<HashTablePlayer meta={meta(more)} data={data} />);
}

// jsdom has no scrollIntoView; the frame calls it only when the address names a step.
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const groups = () => Array.from(screen.getByRole("img").querySelectorAll(":scope > g"));
const reduceMotion = () =>
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));

describe("HashTablePlayer", () => {
  it("is a figure frame with the figure's name and title", () => {
    play(dataOf({ caption: "empty", excerpt: null, state: state(0) }));
    const figure = screen.getByRole("figure", { name: "Figure: Put" });
    expect(figure.id).toBe("put");
    expect(figure.getAttribute("data-steps")).toBe("1");
  });

  it("draws each step's own scene, named by the figure's title", () => {
    play(
      dataOf({ caption: "empty", excerpt: null, state: state(0) }, { caption: "stored", excerpt: null, state: state(1) }),
    );
    expect(screen.getByRole("img", { name: "Put" }).textContent).not.toContain("a");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("img", { name: "Put" }).textContent).toContain("a");
  });

  it("draws the grid layout when the data says so", () => {
    play({ layout: "grid", steps: [{ caption: "grid", excerpt: null, state: { ...state(0), buckets: undefined, counts: [[1, 1]] } }] } as unknown as HashTableData);
    expect(screen.getByRole("img").textContent).toContain("longest 1");
  });

  it("shows each step's line of code behind Show code, and says so when a step has none", () => {
    play(
      dataOf({ caption: "hashes", excerpt: "Map.java:2", state: state(0) }, { caption: "stored", excerpt: null, state: state(1) }),
      { excerpts: { "Map.java:2": excerpt } },
    );
    const show = screen.getByRole("button", { name: "Show code" });
    expect(screen.queryByText("Map.java")).toBeNull();
    fireEvent.click(show);
    expect(screen.getByText("Map.java").closest("p")!.textContent).toBe("Map.java, line 2");
    expect(document.querySelector("[data-current]")!.textContent).toBe("Current line: 2two");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("No line of code for this step.")).toBeTruthy();
  });

  it("has no Show code switch when no step names a line", () => {
    play(dataOf({ caption: "empty", excerpt: null, state: state(0) }));
    expect(screen.queryByRole("button", { name: "Show code" })).toBeNull();
  });

  it("passes the figure's link to the frame", () => {
    play(dataOf({ caption: "empty", excerpt: null, state: state(0) }), { link: { href: "/guides/x/", text: "Read the part →" } });
    expect(screen.getByRole("link", { name: "Read the part →" }).getAttribute("href")).toBe("/guides/x/");
  });

  it("lays out new steps when it is given them", () => {
    const { rerender } = play(dataOf({ caption: "empty", excerpt: null, state: state(0) }));
    rerender(<HashTablePlayer meta={meta()} data={dataOf({ caption: "stored", excerpt: null, state: state(1) })} />);
    expect(screen.getByRole("img", { name: "Put" }).textContent).toContain("a");
  });

  // Motion moves its groups with a style transform; a plain group carries a transform attribute.
  it("tweens the drawing with Motion by default", () => {
    play(dataOf({ caption: "stored", excerpt: null, state: state(1) }));
    expect(groups().length).toBeGreaterThan(0);
    expect(groups().filter((g) => g.hasAttribute("transform"))).toEqual([]);
  });

  it("draws each step in place, with animate off, when the reader prefers reduced motion", () => {
    reduceMotion();
    play(dataOf({ caption: "stored", excerpt: null, state: state(1) }));
    expect(groups().length).toBeGreaterThan(0);
    expect(groups().every((g) => g.hasAttribute("transform"))).toBe(true);
  });
});
