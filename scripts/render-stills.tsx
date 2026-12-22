// Writes `<name>.svg` beside every `<name>.trace.json` in content/guides and fixtures/content/guides: the still that a reader
// without JavaScript sees on the page, and that a link preview may show.
import fs from "node:fs";
import path from "node:path";
import { figureRoots, listFigures, loadTrace, stillPath } from "../lib/figures/load";
import { posix } from "../lib/posix";
import { renderStill } from "../lib/render/stills";

export type StillsDeps = { site: string; log: (line: string) => void; error: (line: string) => void };

/** This site and the console. */
export const DEFAULTS: StillsDeps = {
  site: path.resolve(import.meta.dirname, ".."),
  log: console.log,
  error: console.error,
};

/** `pnpm stills`: draws every still, rewriting only those that changed. Returns the exit code. */
export function main({ site, log, error }: StillsDeps): number {
  try {
    for (const { id, root } of listFigures(figureRoots(site))) {
      const still = stillPath(id, root);
      const svg = renderStill(loadTrace(id, root));
      const before = fs.existsSync(still) ? fs.readFileSync(still, "utf8") : null;
      if (before !== svg) fs.writeFileSync(still, svg);
      const status = before === null ? "wrote" : before === svg ? "unchanged" : "updated";
      log(`${status.padEnd(9)} ${posix(path.relative(site, still))} (${Buffer.byteLength(svg)} bytes)`);
    }
    return 0;
  } catch (failure) {
    error((failure as Error).message);
    return 1;
  }
}
