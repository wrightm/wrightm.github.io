import fs from "node:fs";
import path from "node:path";
import { HOST } from "./site";

export type OutsideLink = { url: string; pages: string[] };

const SITE_ORIGIN = new URL(HOST).origin;
const HREF = /\bhref=(?:"([^"]*)"|'([^']*)')/g;

/** Every `.html` file under `dir`, as a path from `dir` with `/` between folders, in no set order. */
function pagesUnder(dir: string, from = ""): string[] {
  return fs
    .readdirSync(path.join(dir, from), { withFileTypes: true })
    .flatMap((entry) => {
      const found = from ? `${from}/${entry.name}` : entry.name;
      if (entry.isDirectory()) return pagesUnder(dir, found);
      return entry.name.endsWith(".html") ? [found] : [];
    });
}

/** The address an `href` names when it is an http or https link to another site, without its fragment. */
function outside(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href.replaceAll("&amp;", "&"));
  } catch {
    // A relative link or a broken one: neither leaves the site.
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.origin === SITE_ORIGIN) return null;
  url.hash = "";
  return url.href;
}

/**
 * Every link in the built pages under `outDir` to an http or https address that is not on this
 * site, each once (a fragment does not make a new link), with the pages that carry it. Sorted by
 * address, and its pages by name.
 */
export function outsideLinks(outDir: string): OutsideLink[] {
  const found = new Map<string, Set<string>>();
  for (const page of pagesUnder(outDir).sort()) {
    const html = fs.readFileSync(path.join(outDir, page), "utf8");
    for (const match of html.matchAll(HREF)) {
      const url = outside(match[1] ?? match[2]!);
      if (url !== null) found.set(url, (found.get(url) ?? new Set()).add(page));
    }
  }
  return [...found.keys()].sort().map((url) => ({ url, pages: [...found.get(url)!] }));
}
