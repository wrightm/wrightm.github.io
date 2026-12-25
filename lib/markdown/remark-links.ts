import type { Nodes } from "mdast";
import type { Transformer } from "./remark-figures";

/** A link the page can follow as written: a site path, a fragment, a scheme or a protocol-relative address. */
const ABSOLUTE = /^(?:[a-z][a-z\d+.-]*:|\/|#)/i;

/**
 * Points each relative link (and each definition a reference link uses) at `github`, the address
 * of the folder the article was written in, so a link to a file beside it reaches that file on
 * GitHub. With no `github` a relative link fails, naming the page and the link. Images are left
 * alone: a figure's still is not a link.
 */
export function remarkLinks(options: { path: string; github?: string }): Transformer {
  function resolve(url: string): string {
    if (ABSOLUTE.test(url)) return url;
    if (!options.github) {
      throw new Error(`${options.path}: the relative link "${url}" has no GitHub base to resolve it against`);
    }
    return new URL(url, options.github).href;
  }

  function walk(node: Nodes): void {
    if (node.type === "link" || node.type === "definition") node.url = resolve(node.url);
    if ("children" in node) node.children.forEach(walk);
  }

  return walk;
}
