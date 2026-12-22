import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { figureIds, loadTrace, stillPath } from "./lib/figures/load";
import { renderStill } from "./lib/render/stills";

// A still is drawn from its trace by `pnpm stills` and committed beside it. This fails when a trace
// or the drawing code changed and the still did not, and when a figure has no still at all.
const ids = figureIds();

describe("committed stills", () => {
  it("cover every figure the site has", () => {
    expect(ids).toEqual(["hash-map/high-bits", "hash-map/put", "hash-map/resize"]);
  });

  it.each(ids)("%s has an up-to-date still", (id) => {
    const file = stillPath(id);
    const committed = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    const fresh = renderStill(loadTrace(id));
    expect(committed === fresh, `stale still: ${id}. Run pnpm stills`).toBe(true);
  });
});
