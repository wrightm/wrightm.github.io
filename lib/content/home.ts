import fs from "node:fs";
import path from "node:path";
import { CONTENT } from "../figures/load";
import { renderMarkdown } from "../markdown/render";
import { CONTENT_ROOT, readYaml } from "./yaml";

export type Home = { headline: string; lead: string };

const FILE = "home.yaml";
const KEYS = ["headline", "lead"] as const;

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

/** The words at the top of the homepage, from home.yaml. Every error starts with `home.yaml`. */
export function loadHome(root = CONTENT_ROOT): Home {
  const data = readYaml(root, FILE);
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error(`${FILE}: must have a headline and a lead, written as text`);
  }
  const entry = data as Record<string, unknown>;
  const unknown = Object.keys(entry).find((key) => !(KEYS as readonly string[]).includes(key));
  if (unknown !== undefined) throw new Error(`${FILE}: has the unknown key "${unknown}"; the keys are headline and lead`);
  for (const key of KEYS) {
    if (!isText(entry[key])) throw new Error(`${FILE}: needs a ${key}, written as text`);
  }
  return { headline: entry.headline as string, lead: entry.lead as string };
}

/** The Markdown of the about page, from about.md. */
export function loadAbout(root = CONTENT_ROOT): string {
  try {
    return fs.readFileSync(path.join(root, "about.md"), "utf8");
  } catch (error) {
    throw new Error(`about.md: cannot be read (${(error as Error).message})`);
  }
}

/** The about page's Markdown as React elements. Its figures, if it ever has any, are read from `root`, under about/. */
export function renderAbout(markdown: string, root = CONTENT) {
  return renderMarkdown(markdown, { path: "about", root });
}
