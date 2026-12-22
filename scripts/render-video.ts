// Renders a recorded trace as a square MP4 for LinkedIn, with the same renderer the site uses:
//   pnpm video <figure id> <output.mp4>
// The figure id is the one the page uses, such as hash-map/put. Reads the trace from
// content/guides, the file the figure replays. Remotion downloads a headless browser the first
// time it runs.
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { loadTrace } from "../lib/figures/load";
import { FIGURE_ID } from "../lib/figures/name";
import { ofKind } from "../lib/trace/validate";
import { FPS, MAX_FRAMES } from "../remotion/interpolate";
import type { TraceVideoProps } from "../remotion/TraceVideo";

export type VideoDeps = {
  /** The site folder, which holds `content/guides` and `remotion/index.ts`. */
  site: string;
  bundle: typeof bundle;
  selectComposition: typeof selectComposition;
  renderMedia: typeof renderMedia;
  now: () => number;
  log: (line: string) => void;
  error: (line: string) => void;
};

/** This site, Remotion, the clock and the console. */
export const DEFAULTS: VideoDeps = {
  site: path.resolve(import.meta.dirname, ".."),
  bundle,
  selectComposition,
  renderMedia,
  now: Date.now,
  log: console.log,
  error: console.error,
};

async function render([id, output]: string[], deps: VideoDeps) {
  // No id at all reads as "undefined", which is not an id either.
  if (!FIGURE_ID.test(String(id)) || !output) throw new Error("usage: pnpm video <figure id> <output.mp4>");
  const shown = `${id}.trace.json`;
  // The video draws hash tables only (docs/backlog.md), so any other kind is refused here.
  const trace = ofKind(loadTrace(id!, path.join(deps.site, "content", "guides")), "hash-table", shown);
  // The end card links the guide, which is the figure's folders without its name.
  const inputProps: TraceVideoProps = { trace, page: id!.slice(0, id!.lastIndexOf("/")) };

  const started = deps.now();
  const serveUrl = await deps.bundle({ entryPoint: path.join(deps.site, "remotion/index.ts") });
  const composition = await deps.selectComposition({ serveUrl, id: "TraceVideo", inputProps });
  if (composition.durationInFrames > MAX_FRAMES) {
    throw new Error(`${shown}: ${trace.steps.length} steps need ${(composition.durationInFrames / FPS).toFixed(1)} s, over the limit`);
  }
  const outputLocation = path.resolve(output);
  fs.mkdirSync(path.dirname(outputLocation), { recursive: true });
  await deps.renderMedia({ composition, serveUrl, codec: "h264", outputLocation, inputProps });

  const seconds = ((deps.now() - started) / 1000).toFixed(1);
  const bytes = fs.statSync(outputLocation).size;
  deps.log(
    `wrote ${output}: ${composition.width}x${composition.height}, ${(composition.durationInFrames / FPS).toFixed(1)} s, ${bytes} bytes, in ${seconds} s`,
  );
}

/** `pnpm video <id> <output.mp4>`. Returns the exit code. */
export async function main(argv: string[], deps: VideoDeps): Promise<number> {
  try {
    await render(argv, deps);
    return 0;
  } catch (failure) {
    deps.error((failure as Error).message);
    return 1;
  }
}
