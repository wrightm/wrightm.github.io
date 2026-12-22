import { evaluate, nodeTypes } from "@mdx-js/mdx";
import type { ReactElement } from "react";
import * as runtime from "react/jsx-runtime";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { type BodyOptions, markdownComponents } from "./components";
import { remarkFigures, type Transformer } from "./remark-figures";
import { remarkLinks } from "./remark-links";
import { remarkMermaid } from "./remark-mermaid";

/** Drops the first # heading: the page prints the title from the front matter itself. */
function remarkDropTitle(): Transformer {
  return (tree) => {
    // Only a heading has a depth, so a depth of 1 is a # heading.
    const title = tree.children.findIndex((node) => (node as { depth?: number }).depth === 1);
    if (title >= 0) tree.children.splice(title, 1);
  };
}

type HastNode = { tagName?: string; properties: Record<string, unknown>; children?: HastNode[] };

/** What scrolls sideways when it is wider than the page: a code block with a long line, a table with many columns. */
const SCROLLS = ["pre", "table"];

/** Puts every code block and table in the order of Tab, since a reader on a keyboard scrolls what has focus. */
function rehypeFocusableScrolling() {
  const visit = (node: HastNode) => {
    if (SCROLLS.includes(node.tagName!)) node.properties.tabIndex = 0;
    node.children?.forEach(visit);
  };
  return visit;
}

/**
 * An article's Markdown body as React elements. It is read as Markdown, not MDX, so `<` and `{` in
 * prose stay text, while inline HTML such as `<kbd>` passes through as elements.
 *
 * The order matters. GitHub's tables and the like are read first. The title goes before anything
 * looks at headings. Figure and Mermaid elements are made in remark, and rehype-raw is told to pass
 * them through untouched, or it fails on them. Slugs, and the place in the order of Tab of what
 * scrolls, come after rehype-raw, so a heading, pre or table written as raw HTML gets them too.
 *
 * `path` is the article's folder under guides/ and starts every error; `root` is the guides folder
 * it came from, where its figures' traces are; `github` is the address relative links resolve against.
 * `figurePrefix` and `headingOffset` are for a body shown inside another page: see markdownComponents.
 */
export async function renderMarkdown(
  body: string,
  options: { path: string; root: string; github?: string } & BodyOptions,
): Promise<ReactElement> {
  const { default: Content } = await evaluate(body, {
    ...runtime,
    format: "md",
    remarkPlugins: [
      remarkGfm,
      remarkDropTitle,
      [remarkFigures, { path: options.path, root: options.root }],
      remarkMermaid,
      [remarkLinks, { path: options.path, github: options.github }],
    ],
    rehypePlugins: [[rehypeRaw, { passThrough: nodeTypes }], rehypeSlug, rehypeFocusableScrolling],
  });
  const { figurePrefix, headingOffset } = options;
  return <Content components={markdownComponents(options.root, { figurePrefix, headingOffset })} />;
}
