import { CONTENT_ROOT, readYaml } from "./yaml";

export type Series = { slug: string; title: string; summary: string };

const FILE = "series.yaml";
const KEYS = ["slug", "title", "summary"] as const;
const SLUG = /^[a-z0-9-]+$/;

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

/** The series a content folder declares in series.yaml, in the order written. Every error starts with `series.yaml`. */
export function loadSeries(root = CONTENT_ROOT): Series[] {
  const list = readYaml(root, FILE);
  if (!Array.isArray(list)) throw new Error(`${FILE}: must be a list of series, each with a slug, a title and a summary`);
  const slugs = new Map<string, number>();
  return list.map((entry: unknown, index) => {
    const at = index + 1;
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error(`${FILE}: entry ${at} must have a slug, a title and a summary`);
    }
    const data = entry as Record<string, unknown>;
    const unknown = Object.keys(data).find((key) => !(KEYS as readonly string[]).includes(key));
    if (unknown !== undefined) {
      throw new Error(`${FILE}: entry ${at} has the unknown key "${unknown}"; the keys are slug, title and summary`);
    }
    for (const key of KEYS) {
      if (!isText(data[key])) throw new Error(`${FILE}: entry ${at} needs a ${key}, written as text`);
    }
    const series = data as Series;
    if (!SLUG.test(series.slug)) {
      throw new Error(`${FILE}: the slug ${JSON.stringify(series.slug)} must be lower-case letters, digits and hyphens`);
    }
    const first = slugs.get(series.slug);
    if (first !== undefined) throw new Error(`${FILE}: the slug "${series.slug}" is used by entries ${first} and ${at}`);
    slugs.set(series.slug, at);
    return { slug: series.slug, title: series.title, summary: series.summary };
  });
}
