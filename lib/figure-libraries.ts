// Which figure and diagram libraries the site may depend on. A figure is React and SVG by default.
// A library may work out positions; it may not run the algorithm or bring its own look.
// figure-libraries.test.ts pins both lists, so adding to either is a change Michael sees in review.

/** The libraries a figure may use, from the spec's library table. `@remotion/*` is allowed too. */
export const ALLOWED = [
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
];

const BRINGS_ITS_OWN_LOOK = "Made for diagrams the reader edits. It brings its own look and does not lay out nodes.";

/** The libraries refused outright, each with the spec's reason. */
export const REFUSED: Record<string, string> = {
  reactflow: BRINGS_ITS_OWN_LOOK,
  "@xyflow/react": BRINGS_ITS_OWN_LOOK,
  cytoscape:
    "It runs graph algorithms itself, and every step here must come from the real code. It draws on canvas, so there is no sharp still.",
};

/** A package name that looks like a figure, chart, diagram or animation library. */
const FIGURE_LIKE =
  /^(d3|three|@react-three|cytoscape|reactflow|@xyflow|vis-|sigma|konva|pixi|chart|echarts|recharts|plotly|mafs|elk|dagre|gojs|jointjs|mermaid|motion|framer-motion|gsap|animejs|remotion|@remotion)/;

const FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

/** One line for each figure library in a package.json that is refused or not on the allowed list. */
export function check(pkg: unknown): string[] {
  const fields = pkg as Record<string, Record<string, string> | undefined>;
  const problems: string[] = [];
  for (const name of FIELDS.flatMap((field) => Object.keys(fields[field] ?? {}))) {
    if (Object.hasOwn(REFUSED, name)) {
      problems.push(`${name} is refused: ${REFUSED[name]}`);
    } else if (FIGURE_LIKE.test(name) && !ALLOWED.includes(name) && !name.startsWith("@remotion/")) {
      problems.push(
        `${name} is a figure library that is not on the allowed list (${ALLOWED.join(", ")}). ` +
          "Adding one is a deliberate change Michael reviews: see Figures in CLAUDE.md.",
      );
    }
  }
  return problems;
}
