// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HashTableState } from "../../trace/types";
import { HashTableSvg } from "./HashTableSvg";
import { layoutHashTable } from "./layout";
import { NOTEBOOK } from "./palette";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const awkward = `a"b\\c<&\nü`;

const state: HashTableState = {
  capacity: 2,
  size: 1,
  threshold: 1,
  buckets: [[{ id: "k:x", key: awkward, value: "v", hash: "0x0" }], []],
  focus: { bucket: 0, node: "k:x" },
  pipeline: { key: awkward, hashCode: "0x00000001", spread: "0x00000001", index: 0 },
};

describe("HashTableSvg", () => {
  it("draws keys as text, unchanged, never as markup", () => {
    const { container } = render(
      <HashTableSvg scene={layoutHashTable(state, "chains")} palette={NOTEBOOK} animate={false} label="A table" />,
    );
    const texts = Array.from(container.querySelectorAll("text")).map((t) => t.textContent);
    expect(texts.filter((t) => t === awkward)).toHaveLength(2); // the node and the pipeline key
    expect(container.querySelector("b, script")).toBeNull();
    expect(container.querySelector("svg")!.getAttribute("aria-label")).toBe("A table");
  });

  it("draws each item where `positions` says, with the given opacity", () => {
    const { container } = render(
      <HashTableSvg
        scene={layoutHashTable(state, "chains")}
        palette={NOTEBOOK}
        animate
        positions={{ "k:x": { x: 7, y: 9, opacity: 0.5 } }}
      />,
    );
    // The node, not the pipeline's key box: it holds the key being put, so it has the new fill.
    const node = Array.from(container.querySelectorAll("g")).find((g) => g.textContent === awkward && g.querySelector(`rect[fill='${NOTEBOOK.newFill}']`));
    expect(node!.getAttribute("transform")).toBe("translate(7 9)");
    expect(node!.getAttribute("opacity")).toBe("0.5");
  });

  it("draws a 1024-bucket grid as one path per colour band in use", () => {
    const grid: HashTableState = { ...state, capacity: 1024, buckets: Array.from({ length: 1024 }, () => []), focus: null };
    const { container } = render(<HashTableSvg scene={layoutHashTable(grid, "grid")} palette={NOTEBOOK} animate />);
    expect(container.querySelectorAll("path[d^='M']").length).toBeLessThanOrEqual(5 + 3); // bands, plus pipeline arrowheads
    expect(container.querySelectorAll("rect").length).toBeLessThan(40);
  });

  it("draws a focused or fading grid cell on its own, outlining only the focused one heavily", () => {
    const grid: HashTableState = { ...state, capacity: 64, buckets: Array.from({ length: 64 }, () => []), focus: { bucket: 3, node: null }, pipeline: null };
    const { container } = render(
      <HashTableSvg
        scene={layoutHashTable(grid, "grid")}
        palette={NOTEBOOK}
        animate={false}
        positions={{ "b:5": { x: 1, y: 2, opacity: 0.5 } }}
      />,
    );
    const cells = Array.from(container.querySelectorAll("g > rect"), (r) => ({
      width: r.getAttribute("stroke-width"),
      at: r.parentElement!.getAttribute("transform"),
      opacity: r.parentElement!.getAttribute("opacity"),
    })).filter((c) => c.width !== null);
    expect(cells.filter((c) => c.width === "2.5")).toEqual([expect.objectContaining({ opacity: null })]);
    expect(cells.filter((c) => c.opacity !== null)).toEqual([{ width: "0.5", at: "translate(1 2)", opacity: "0.5" }]);
  });

  it("rounds every box's corners by 2, and only by 2", () => {
    const grid: HashTableState = { ...state, capacity: 4, buckets: [[], [], [], []], focus: null, pipeline: null };
    const chainsDrawing = render(
      <HashTableSvg scene={layoutHashTable(state, "chains")} palette={NOTEBOOK} animate={false} />,
    ).container;
    const gridDrawing = render(
      <HashTableSvg scene={layoutHashTable(grid, "grid")} palette={NOTEBOOK} animate={false} />,
    ).container;
    // Two buckets, one node and four pipeline boxes; then the grid's five legend swatches.
    expect(chainsDrawing.querySelectorAll("rect")).toHaveLength(7);
    expect(gridDrawing.querySelectorAll("rect")).toHaveLength(5);
    for (const rect of [...chainsDrawing.querySelectorAll("rect"), ...gridDrawing.querySelectorAll("rect")]) {
      expect([rect.getAttribute("rx"), rect.getAttribute("ry")]).toEqual(["2", "2"]);
    }
  });

  // The accent alone is under 3:1 on the darker heat bands, so a 1px ring in the node fill sits
  // just outside the accent stroke: it meets the 2.5px stroke's outer edge, 1.25 out from the cell.
  it("draws a focused grid cell with a 1px ring in the node fill outside its accent stroke", () => {
    const grid: HashTableState = {
      ...state,
      capacity: 64,
      buckets: Array.from({ length: 64 }, (_, b) =>
        b === 3 ? Array.from({ length: 5 }, (_, i) => ({ id: `k:${i}`, key: String(i), value: "v", hash: "0x0" })) : [],
      ),
      focus: { bucket: 3, node: null },
      pipeline: null,
    };
    const { container } = render(
      <HashTableSvg scene={layoutHashTable(grid, "grid")} palette={NOTEBOOK} animate={false} />,
    );
    // Bucket 3 is the fourth cell of the first row: x 3 × 16, at the table's top, y 84.
    const cell = container.querySelector("g[transform='translate(48 84)']")!;
    const strokes = Array.from(cell.children, (r) => ({
      tag: r.tagName,
      x: r.getAttribute("x"),
      y: r.getAttribute("y"),
      width: r.getAttribute("width"),
      height: r.getAttribute("height"),
      fill: r.getAttribute("fill"),
      stroke: r.getAttribute("stroke"),
      strokeWidth: r.getAttribute("stroke-width"),
      dashes: r.getAttribute("stroke-dasharray"),
    }));
    expect(strokes).toEqual([
      // Outer, drawn first: the ring, centred 1.75 out so it starts where the accent stroke ends.
      {
        tag: "rect",
        x: "-1.75",
        y: "-1.75",
        width: "17.5",
        height: "17.5",
        fill: "none",
        stroke: NOTEBOOK.nodeFill,
        strokeWidth: "1",
        dashes: null,
      },
      // Inner: the cell in its band's colour (five nodes: band 3), outlined in the accent, dashed.
      {
        tag: "rect",
        x: null,
        y: null,
        width: "14",
        height: "14",
        fill: NOTEBOOK.heat[3],
        stroke: NOTEBOOK.focus,
        strokeWidth: "2.5",
        dashes: "5 3",
      },
    ]);
  });

  it("pads the drawing by 8 on every side, and scales down but never past its own size", () => {
    const { container } = render(
      <HashTableSvg scene={{ width: 100, height: 50, items: [] }} palette={NOTEBOOK} animate={false} />,
    );
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("viewBox")).toBe("-8 -8 116 66");
    expect(svg.getAttribute("width")).toBe("100%");
    expect(svg.getAttribute("style")).toBe("max-width: 116px; height: auto; display: block; margin: 0px auto;");
  });

  it("draws the grid's bands with no warnings from React", () => {
    const errors = vi.spyOn(console, "error");
    const grid: HashTableState = {
      ...state,
      capacity: 4,
      buckets: [[], [{ id: "k:a", key: "a", value: "v", hash: "0x0" }], [], []],
      focus: null,
      pipeline: null,
    };
    const { container } = render(<HashTableSvg scene={layoutHashTable(grid, "grid")} palette={NOTEBOOK} animate />);
    expect(Array.from(container.querySelectorAll("path[fill]"), (p) => p.getAttribute("fill"))).toEqual(
      [NOTEBOOK.heat[0], NOTEBOOK.heat[1]],
    );
    expect(errors).not.toHaveBeenCalled();
  });
});
