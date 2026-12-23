import fs from "node:fs";
import path from "node:path";
import { posix } from "../posix";
import { originProblems } from "../figures/provenance";
import { readJson } from "../read-json";
import { type FrontMatter, SOURCE, splitFrontMatter } from "./frontmatter";
import { loadPopular } from "./popular";
import { figureCount, readingMinutes } from "./reading";
import { loadSeries, type Series } from "./series";
import { CONTENT_ROOT } from "./yaml";

export type Guide = FrontMatter & {
  /** "hash-map" or "example/first-part": the folders under guides/ that hold its index.md. */
  path: string;
  url: string;
  body: string;
  minutes: number;
  figures: number;
};

export type Library = {
  series: (Series & { parts: Guide[] })[];
  standalone: Guide[];
  /** Every guide, newest first. */
  all: Guide[];
  popular: Guide[];
};

/** The fixtures, which the tests and the kit page read and the site never publishes: fixtures/content. */
export const FIXTURES = path.join(process.cwd(), "fixtures", "content");

const INDEX = "index.md";

/** The folder of every guide below `dir` (any folder with an index.md), as paths below `base`, sorted. */
function guideFolders(base: string, dir = base): string[] {
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const folder = path.join(dir, entry.name);
    if (fs.existsSync(path.join(folder, INDEX))) found.push(posix(path.relative(base, folder)));
    found.push(...guideFolders(base, folder));
  }
  return found.sort();
}

/**
 * A guide's source must name the repository and commit its provenance.json records, so its links show
 * the code its figures were recorded from. A guide with no source, or no provenance.json, has nothing to check.
 */
function checkSource(source: string | undefined, folder: string, dir: string) {
  const file = path.join(dir, "provenance.json");
  if (source === undefined || !fs.existsSync(file)) return;
  const shown = `guides/${folder}/provenance.json`;
  const recorded = readJson(file, shown) as { repo?: unknown; commit?: unknown };
  const problems = originProblems(recorded, shown);
  if (problems.length > 0) throw new Error(problems.join("; "));
  const [, repo, commit] = SOURCE.exec(source)!;
  if (repo === recorded.repo && commit === recorded.commit) return;
  const named = repo === recorded.repo ? `commit ${commit}` : `${repo} at ${commit}`;
  throw new Error(
    `guides/${folder}/${INDEX}: source names ${named}, but provenance.json records that the guide's files were copied from ${String(recorded.repo)} at ${String(recorded.commit)}; the links must show the code the figures were recorded from`,
  );
}

/** Newest first. Dates are YYYY-MM-DD, so comparing them as text compares the days. */
const newestFirst = (a: Guide, b: Guide) => b.date.localeCompare(a.date);

/**
 * Every guide under `root/guides`, read and checked against series.yaml and popular.yaml. A folder
 * with no index.md is not a guide, so a folder that holds only figures is skipped. Any contradiction,
 * a source that disagrees with its provenance.json among them, throws an error that starts with the file at fault.
 */
export function loadLibrary(root = CONTENT_ROOT): Library {
  const series = loadSeries(root);
  const popular = loadPopular(root);
  const declared = series.map((s) => s.slug);
  const guidesDir = path.join(root, "guides");
  const claimed = new Map<string, string>();

  const all = (fs.existsSync(guidesDir) ? guideFolders(guidesDir) : []).map((folder): Guide => {
    const file = `guides/${folder}/${INDEX}`;
    const text = fs.readFileSync(path.join(guidesDir, folder, INDEX), "utf8");
    const { data, body } = splitFrontMatter(text, file);
    const [first] = folder.split("/");
    if (data.series !== undefined) {
      if (!declared.includes(data.series)) {
        throw new Error(`${file}: series "${data.series}" is not declared in series.yaml (declared: ${declared.join(", ") || "none"})`);
      }
      if (folder.split("/").length !== 2 || first !== data.series) {
        throw new Error(`${file}: a part of series "${data.series}" must be in a folder named guides/${data.series}/<name>/`);
      }
      const key = `${data.series}/${data.part}`;
      const other = claimed.get(key);
      if (other !== undefined) {
        throw new Error(`${file}: part ${data.part} of series "${data.series}" is also claimed by ${other}`);
      }
      claimed.set(key, file);
    } else if (declared.includes(first!)) {
      throw new Error(
        folder === first
          ? `${file}: a guide that is in no series cannot be named "${first}", the slug of a series`
          : `${file}: a guide that is in no series cannot be in guides/${first}/, the folder of a series`,
      );
    }
    checkSource(data.source, folder, path.join(guidesDir, folder));
    return { ...data, path: folder, url: `/guides/${folder}/`, body, minutes: readingMinutes(body), figures: figureCount(body) };
  });
  // The folders were read in order of path and a sort keeps the order of equals, so one day's guides stay in order of path.
  all.sort(newestFirst);

  const guideAt = (guidePath: string) => all.find((g) => g.path === guidePath);
  return {
    series: series.map((s) => ({ ...s, parts: all.filter((g) => g.series === s.slug).sort((a, b) => a.part! - b.part!) })),
    standalone: all.filter((g) => g.series === undefined),
    all,
    popular: popular.map((guidePath) => {
      const guide = guideAt(guidePath);
      if (!guide) {
        throw new Error(`popular.yaml: "${guidePath}" is not a guide; the guides are ${all.map((g) => g.path).join(", ") || "none"}`);
      }
      return guide;
    }),
  };
}

/** The part before and the part after a guide in its series; a standalone guide has neither. */
export function neighbours(library: Library, guide: Guide): { previous: Guide | null; next: Guide | null } {
  const parts = library.series.find((s) => s.slug === guide.series)?.parts ?? [];
  const at = parts.findIndex((g) => g.path === guide.path);
  return { previous: parts[at - 1] ?? null, next: parts[at + 1] ?? null };
}

/** The newest guide, or null when there is none. */
export function latestGuide(library: Library): Guide | null {
  return library.all[0] ?? null;
}
