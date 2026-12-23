import fs from "node:fs";
import path from "node:path";
import type { Excerpt } from "../../components/SourceExcerpt";
import { CONTEXT_LINES } from "../../components/SourceExcerpt";
import { posix } from "../posix";
import { readJson } from "../read-json";
import type { Trace } from "../trace/types";
import { validateTrace } from "../trace/validate";
import { FIGURE_ID } from "./name";

/** Where the guides and their figures are kept: content/guides, under the folder the build runs in. */
export const CONTENT = path.join(process.cwd(), "content", "guides");

/** The fixture guides, which only the kit page shows: fixtures/content/guides. They are never published as pages. */
export const FIXTURE_GUIDES = path.join(process.cwd(), "fixtures", "content", "guides");

/** The folders of guides a site holds figures in: its content, then its fixtures. */
export function figureRoots(site = process.cwd()): string[] {
  return [path.join(site, "content", "guides"), path.join(site, "fixtures", "content", "guides")];
}

/** The folders the build looks for figures in. */
export const FIGURE_ROOTS = figureRoots();

const TRACE = ".trace.json";

/**
 * The entries of a figure root, or null when the root is not there, as in a clone with no guide,
 * since git keeps no empty folder. Only a missing root counts: a root that is there but cannot be
 * read or reached, or is a file, fails, so a fault is never mistaken for an empty site.
 */
export function rootEntries(root: string): fs.Dirent[] | null {
  try {
    return fs.readdirSync(root, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** "hash-map/put" is the guide "hash-map" and the name "put". */
function split(id: string): { guide: string; name: string } {
  const at = id.lastIndexOf("/");
  return { guide: id.slice(0, at), name: id.slice(at + 1) };
}

/** The trace of a figure: `<guide>/animations/<name>.trace.json`. */
export function tracePath(id: string, root = CONTENT): string {
  const { guide, name } = split(id);
  return path.join(root, guide, "animations", `${name}${TRACE}`);
}

/** The still of a figure, beside its trace: `<guide>/animations/<name>.svg`. */
export function stillPath(id: string, root = CONTENT): string {
  const { guide, name } = split(id);
  return path.join(root, guide, "animations", `${name}.svg`);
}

/** The validated trace of a figure. Every error starts with `<id>.trace.json`. */
export function loadTrace(id: string, root = CONTENT): Trace {
  if (!FIGURE_ID.test(id)) {
    throw new Error(`Figure: an id is folders then a name, such as "hash-map/put", found ${JSON.stringify(id)}`);
  }
  const shown = `${id}${TRACE}`;
  const file = tracePath(id, root);
  if (!fs.existsSync(file)) throw new Error(`${shown}: no trace at ${posix(path.relative(root, file))}`);
  return validateTrace(readJson(file, shown), shown);
}

/**
 * The excerpt for every line the trace names, keyed `<file>:<line>`, cut from the guide's
 * `sources/` folder. Throws on a file that is not there or a line past its end.
 */
export function excerptsOf(trace: Trace, id: string, root = CONTENT): Record<string, Excerpt> {
  const shown = `${id}${TRACE}`;
  const { guide } = split(id);
  const files = new Map<string, string[]>();
  const excerpts: Record<string, Excerpt> = {};
  for (const step of trace.steps) {
    if (step.source === null) continue;
    const { file, line } = step.source;
    if (!files.has(file)) {
      const from = path.join(root, guide, "sources", file);
      if (!fs.existsSync(from)) throw new Error(`${shown}: source file not found: ${guide}/sources/${file}`);
      files.set(file, fs.readFileSync(from, "utf8").replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n"));
    }
    const lines = files.get(file)!;
    if (line < 1 || line > lines.length) {
      throw new Error(`${shown}: line ${line} is outside ${file}, which has ${lines.length} lines`);
    }
    const start = Math.max(1, line - CONTEXT_LINES);
    excerpts[`${file}:${line}`] = { file, line, start, lines: lines.slice(start - 1, line + CONTEXT_LINES) };
  }
  return excerpts;
}

/**
 * The id of every trace in an `animations/` folder under `root`, sorted. A root that is not there
 * holds none, as in a clone with no guide, since git keeps no empty folder. Fails on a name that breaks the rule.
 */
export function figureIds(root = CONTENT): string[] {
  const top = rootEntries(root);
  if (top === null) return [];
  const ids: string[] = [];
  const walk = (dir: string, entries = fs.readdirSync(dir, { withFileTypes: true })) => {
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      if (entry.name !== "animations") {
        walk(full);
        continue;
      }
      for (const file of fs.readdirSync(full)) {
        if (!file.endsWith(TRACE)) continue;
        const id = path.posix.join(posix(path.relative(root, dir)), file.slice(0, -TRACE.length));
        if (!FIGURE_ID.test(id)) {
          throw new Error(
            `${posix(path.relative(root, path.join(full, file)))}: ${JSON.stringify(id)} is not a figure id: folders then a name, in lower-case letters, digits and hyphens`,
          );
        }
        ids.push(id);
      }
    }
  };
  walk(root, top);
  return ids.sort();
}

/**
 * Every figure under the roots, with the root it is in, sorted by id. A root that is not there holds
 * none. One id in two roots would let a fixture hide a real figure, or the reverse, so it fails naming both traces.
 */
export function listFigures(roots = FIGURE_ROOTS): { id: string; root: string }[] {
  const found = new Map<string, string>();
  for (const root of roots) {
    for (const id of figureIds(root)) {
      const other = found.get(id);
      if (other !== undefined) {
        throw new Error(`${id}: the same figure is in two places, ${tracePath(id, other)} and ${tracePath(id, root)}`);
      }
      found.set(id, root);
    }
  }
  return [...found.keys()].sort().map((id) => ({ id, root: found.get(id)! }));
}
