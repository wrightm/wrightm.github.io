import fs from "node:fs";
import path from "node:path";
import { posix } from "../posix";
import { FIGURE_ROOTS, listFigures, stillPath } from "./load";

const SVG = ".svg";

/** One address for each figure: its folders, then its name with `.svg` ("hash-map", "put.svg"). */
export function stillParams(roots = FIGURE_ROOTS): { id: string[] }[] {
  return listFigures(roots).map(({ id }) => ({ id: `${id}${SVG}`.split("/") }));
}

/**
 * The still at an address, or 404, found in whichever root holds the figure. Only an id
 * `listFigures` lists is ever read, so an address cannot reach any other file. A figure whose still is missing throws, because a static export writes a
 * 404 body to disk as if it were the file, so a missing still would become a "Not found" `.svg`
 * instead of failing the build.
 */
export function stillResponse(segments: string[], roots = FIGURE_ROOTS): Response {
  const address = segments.join("/");
  const id = address.slice(0, -SVG.length);
  const figure = address.endsWith(SVG) ? listFigures(roots).find((f) => f.id === id) : undefined;
  if (figure === undefined) {
    return new Response("Not found", { status: 404 });
  }
  const { root } = figure;
  const file = stillPath(id, root);
  if (!fs.existsSync(file)) {
    throw new Error(`${id}: no still at ${posix(path.relative(root, file))}; run pnpm stills to draw it`);
  }
  return new Response(new Uint8Array(fs.readFileSync(file)), { headers: { "content-type": "image/svg+xml" } });
}
