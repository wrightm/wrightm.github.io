import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { listFigures, loadTrace, stillPath } from "./lib/figures/load";
import { renderStill } from "./lib/render/stills";

// A still is drawn from its trace by `pnpm stills` and committed beside it. This fails when a trace
// or the drawing code changed and the still did not, and when a figure has no still at all. The
// fixture figure, which the kit page shows, is held to the same rule as the site's own.
const figures = listFigures();

describe("committed stills", () => {
  it("cover every figure the site has", () => {
    expect(figures.map((f) => f.id)).toEqual([
      "example/first-part/put",
      "hash-map/high-bits",
      "hash-map/put",
      "hash-map/resize",
    ]);
  });

  it.each(figures.map((f) => [f.id, f.root] as const))("%s has an up-to-date still", (id, root) => {
    const file = stillPath(id, root);
    const committed = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    const fresh = renderStill(loadTrace(id, root));
    expect(committed === fresh, `stale still: ${id}. Run pnpm stills`).toBe(true);
  });
});
