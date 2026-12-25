import path from "node:path";
import { describe, expect, it } from "vitest";
import { ALLOWED, check, REFUSED } from "./lib/figure-libraries";
import { readJson } from "./lib/read-json";

// A figure is React and SVG by default. A library may work out positions; it may not run the
// algorithm or bring its own look. Adding to either list is a deliberate edit, made here and in
// lib/figure-libraries.ts, that Michael sees in review (see "Figures" in CLAUDE.md).
describe("the figure libraries", () => {
  it("allows exactly the libraries in the spec's table", () => {
    expect(ALLOWED).toEqual([
      "motion",
      "d3-scale",
      "d3-shape",
      "d3-hierarchy",
      "d3-force",
      "mafs",
      "three",
      "@react-three/fiber",
      "elkjs",
      "mermaid",
      "remotion",
    ]);
  });

  it("refuses React Flow and Cytoscape, with the spec's reasons", () => {
    const flow = "Made for diagrams the reader edits. It brings its own look and does not lay out nodes.";
    expect(REFUSED).toEqual({
      reactflow: flow,
      "@xyflow/react": flow,
      cytoscape:
        "It runs graph algorithms itself, and every step here must come from the real code. It draws on canvas, so there is no sharp still.",
    });
  });

  it("refuses a refused library and says why", () => {
    expect(check({ dependencies: { cytoscape: "3.0.0" } })).toEqual([
      expect.stringContaining("runs graph algorithms itself"),
    ]);
    expect(check({ dependencies: { cytoscape: "3.0.0" } })[0]).toMatch(/^cytoscape is refused: It runs/);
  });

  it("refuses a figure library that is on neither list, and names the allowed list", () => {
    expect(check({ devDependencies: { "vis-network": "1.0.0" } })[0]).toContain("motion, d3-scale");
    expect(check({ devDependencies: { "vis-network": "1.0.0" } })).toEqual([
      `vis-network is a figure library that is not on the allowed list (${ALLOWED.join(", ")}). ` +
        "Adding one is a deliberate change Michael reviews: see Figures in CLAUDE.md.",
    ]);
  });

  it.each(["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"])(
    "reads %s",
    (field) => {
      expect(check({ [field]: { reactflow: "11.0.0" } })).toEqual([expect.stringMatching(/^reactflow is refused/)]);
    },
  );

  it.each([
    "d3",
    "three-stdlib",
    "@react-three/drei",
    "cytoscape-dagre",
    "@xyflow/system",
    "vis-timeline",
    "sigma",
    "konva",
    "pixi.js",
    "chart.js",
    "echarts",
    "recharts",
    "plotly.js",
    "mafs-extra",
    "elk",
    "dagre",
    "gojs",
    "jointjs",
    "mermaid-cli",
    "motion-plus",
    "framer-motion",
    "gsap",
    "animejs",
    "remotion-extra",
  ])("treats %s as a figure library that is not allowed", (name) => {
    expect(check({ dependencies: { [name]: "1.0.0" } })).toEqual([expect.stringMatching(new RegExp(`^${name.replace(/[.]/g, "\\.")} is a figure library`))]);
  });

  it.each([...ALLOWED, "@remotion/bundler", "@remotion/fonts"])("allows %s", (name) => {
    expect(check({ dependencies: { [name]: "1.0.0" } })).toEqual([]);
  });

  it.each(["next", "react", "zod", "@types/three", "@types/d3-scale", "react-motion-x", "not-remotion", "constructor"])(
    "leaves %s alone: it is not a figure library",
    (name) => {
      expect(check({ dependencies: { [name]: "1.0.0" } })).toEqual([]);
    },
  );

  it("reports every library it refuses, in order", () => {
    expect(check({ dependencies: { cytoscape: "1", next: "1" }, devDependencies: { gsap: "1" } })).toEqual([
      expect.stringMatching(/^cytoscape is refused/),
      expect.stringMatching(/^gsap is a figure library/),
    ]);
  });

  it("passes a package.json with no dependencies", () => {
    expect(check({})).toEqual([]);
  });

  it("passes this repo's package.json", () => {
    expect(check(readJson(path.join(import.meta.dirname, "package.json"), "package.json"))).toEqual([]);
  });
});
