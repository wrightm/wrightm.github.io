// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HashTableState } from "../../trace/types";
import { HashTableSvg } from "./HashTableSvg";
import { layoutHashTable, type Scene, type SceneItem } from "./layout";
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

// Each kind of item drawn on its own, so every colour, width and position is checked. Each item has
// its own x, which finds its group by the translate the drawing gives it.
describe("HashTableSvg, item by item", () => {
  const box = (x: number, more: Omit<SceneItem, "x" | "y">): SceneItem => ({ x, y: 0, ...more });
  const scene: Scene = {
    width: 1000,
    height: 30,
    items: [
      box(0, { id: "b:0", kind: "bucket", w: 40, h: 28, text: "0", emphasis: "none" }),
      box(50, { id: "b:1", kind: "bucket", w: 40, h: 28, text: "1", emphasis: "focus" }),
      box(100, { id: "plain", kind: "node", w: 60, h: 28, text: "a", emphasis: "none" }),
      box(200, { id: "compared", kind: "node", w: 60, h: 28, text: "b", emphasis: "focus" }),
      box(300, { id: "new", kind: "node", w: 60, h: 28, text: "c", emphasis: "new" }),
      box(400, { id: "p:key", kind: "pipeline", w: 60, h: 28, text: "d", emphasis: "none" }),
      box(500, { id: "l:b:0", kind: "link", w: 20, h: 28 }),
      box(600, { id: "s:size", kind: "label", w: 50, h: 16, text: "size 2" }),
      box(700, { id: "legend:2", kind: "label", w: 40, h: 22, text: "2–3", count: 2, size: 16 }),
    ],
  };

  // Corners are left out: the corners test above checks every rx and ry.
  const ATTRIBUTES = [
    "x",
    "y",
    "x1",
    "y1",
    "x2",
    "y2",
    "d",
    "width",
    "height",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-dasharray",
    "font-weight",
    "font-size",
    "text-anchor",
    "dominant-baseline",
    "style",
  ];

  /** What is drawn for the item at `x`: each element's tag, set attributes and text. */
  function drawn(x: number) {
    const { container } = render(<HashTableSvg scene={scene} palette={NOTEBOOK} animate={false} />);
    const group = container.querySelector(`svg > g[transform='translate(${x} 0)']`)!;
    return Array.from(group.children, (element) => ({
      tag: element.tagName,
      ...Object.fromEntries(
        ATTRIBUTES.filter((name) => element.hasAttribute(name)).map((name) => [name, element.getAttribute(name)]),
      ),
      ...(element.tagName === "text" ? { text: element.textContent } : {}),
    }));
  }

  const centred = { "text-anchor": "middle", "dominant-baseline": "central" };
  // A key's spaces and line breaks are drawn as they are, not collapsed.
  const keyText = { ...centred, style: "white-space: pre;" };

  it("draws a bucket in the code fill with a muted edge and its number centred", () => {
    expect(drawn(0)).toEqual([
      { tag: "rect", width: "40", height: "28", fill: NOTEBOOK.bucketFill, stroke: NOTEBOOK.bucketStroke, "stroke-width": "1" },
      { tag: "text", x: "20", y: "14", ...centred, fill: NOTEBOOK.muted, text: "0" },
    ]);
  });

  it("outlines a focused bucket in the accent, thick and dashed", () => {
    expect(drawn(50)[0]).toEqual({
      tag: "rect",
      width: "40",
      height: "28",
      fill: NOTEBOOK.bucketFill,
      stroke: NOTEBOOK.focus,
      "stroke-width": "2.5",
      "stroke-dasharray": "5 3",
    });
  });

  it("draws a node in the node fill with a dark edge and its key centred in normal weight", () => {
    expect(drawn(100)).toEqual([
      { tag: "rect", width: "60", height: "28", fill: NOTEBOOK.nodeFill, stroke: NOTEBOOK.nodeStroke, "stroke-width": "1" },
      { tag: "text", x: "30", y: "14", ...keyText, fill: NOTEBOOK.text, "font-weight": "400", text: "a" },
    ]);
  });

  it("outlines a node being compared in the accent, keeping the node fill", () => {
    expect(drawn(200)[0]).toEqual({
      tag: "rect",
      width: "60",
      height: "28",
      fill: NOTEBOOK.nodeFill,
      stroke: NOTEBOOK.focus,
      "stroke-width": "2.5",
      "stroke-dasharray": "5 3",
    });
  });

  it("draws the node being put in green, with a thick solid edge and its key in bold", () => {
    expect(drawn(300)).toEqual([
      { tag: "rect", width: "60", height: "28", fill: NOTEBOOK.newFill, stroke: NOTEBOOK.newStroke, "stroke-width": "3" },
      { tag: "text", x: "30", y: "14", ...keyText, fill: NOTEBOOK.text, "font-weight": "700", text: "c" },
    ]);
  });

  it("draws a pipeline box in blue, with its text centred in normal weight", () => {
    expect(drawn(400)).toEqual([
      {
        tag: "rect",
        width: "60",
        height: "28",
        fill: NOTEBOOK.pipelineFill,
        stroke: NOTEBOOK.pipelineStroke,
        "stroke-width": "1",
      },
      { tag: "text", x: "30", y: "14", ...keyText, fill: NOTEBOOK.text, "font-weight": "400", text: "d" },
    ]);
  });

  it("draws a link as a muted line to an arrowhead at its right end, halfway down", () => {
    expect(drawn(500)).toEqual([
      { tag: "line", x1: "2", y1: "14", x2: "14", y2: "14", stroke: NOTEBOOK.link, "stroke-width": "1.5" },
      { tag: "path", d: "M 19 14 l -6 -4 v 8 z", fill: NOTEBOOK.link },
    ]);
  });

  it("draws a label as muted text centred in its box, at 12px unless it says otherwise", () => {
    expect(drawn(600)).toEqual([
      { tag: "text", x: "25", y: "8", ...centred, fill: NOTEBOOK.muted, "font-size": "12", text: "size 2" },
    ]);
  });

  it("draws a legend entry as a swatch of its band as tall as the text, then the text", () => {
    expect(drawn(700)).toEqual([
      {
        tag: "rect",
        y: "3",
        width: "16",
        height: "16",
        fill: NOTEBOOK.heat[2],
        stroke: NOTEBOOK.bucketStroke,
        "stroke-width": "0.5",
      },
      { tag: "text", x: "22", y: "11", "dominant-baseline": "central", fill: NOTEBOOK.muted, "font-size": "16", text: "2–3" },
    ]);
  });

  it("draws a band's grid cells as one path of squares in a row", () => {
    const grid: HashTableState = { ...state, capacity: 3, buckets: [[], [], []], focus: null, pipeline: null };
    const { container } = render(<HashTableSvg scene={layoutHashTable(grid, "grid")} palette={NOTEBOOK} animate={false} />);
    const cells = container.querySelector("svg > path")!;
    expect(cells.getAttribute("d")).toBe("M0 84h14v14h-14zM16 84h14v14h-14zM32 84h14v14h-14z");
    expect([cells.getAttribute("fill"), cells.getAttribute("stroke"), cells.getAttribute("stroke-width")]).toEqual([
      NOTEBOOK.heat[0],
      NOTEBOOK.bucketStroke,
      "0.5",
    ]);
  });
});
