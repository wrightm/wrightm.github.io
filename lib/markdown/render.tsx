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

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties: Record<string, unknown>;
  children: HastNode[];
};

/** A node's text, as a screen reader would read it. */
function text(node: HastNode): string {
  return node.value ?? node.children.map(text).join("");
}

/** The properties that make a block that scrolls sideways a region a reader on a keyboard can reach by Tab, and name it. */
function region(kind: string, label: string): Record<string, unknown> {
  return { dataScroll: kind, role: "region", ariaLabel: label, tabIndex: 0 };
}

/**
 * "Code block", numbered in the order of the body when it has more than one, since a screen reader
 * lists regions by name and a list of one name repeated helps no one, with the block's language
 * when it names one: "Code block: java", or "Code block 2 of 3: java".
 */
function codeLabel(pre: HastNode, n: number, of: number): string {
  const code = pre.children.find((child) => child.tagName === "code");
  const language = (code?.properties.className as string[] | undefined)?.find((name) => name.startsWith("language-"));
  const name = of > 1 ? `Code block ${n} of ${of}` : "Code block";
  return language ? `${name}: ${language.slice("language-".length)}` : name;
}

/** Every pre in the tree, in document order. */
function pres(node: HastNode): HastNode[] {
  return (node.children ?? []).flatMap((child) => [...(child.tagName === "pre" ? [child] : []), ...pres(child)]);
}

/** "Table", with the table's column headings when it has some: "Table: Operation, Cost". */
function tableLabel(table: HastNode): string {
  const headings: string[] = [];
  const collect = (node: HastNode) => {
    if (node.tagName === "th") headings.push(text(node));
    else node.children?.forEach(collect);
  };
  collect(table);
  return headings.length ? `Table: ${headings.join(", ")}` : "Table";
}

/**
 * Makes what can be wider than the page, a code block with a long line or a table with many
 * columns, a named region in the order of Tab, since a reader on a keyboard scrolls what has focus.
 * A pre scrolls itself and takes the region's properties. A table is left a table, because a table
 * whose display is changed loses its meaning to some screen readers, and goes inside a region that
 * scrolls. Whether a block overflows depends on the reader's screen and text size, which a build
 * cannot know, so every one is a region.
 */
function rehypeScrollingRegions() {
  return (tree: HastNode) => {
    const code = pres(tree);
    code.forEach((pre, i) => Object.assign(pre.properties, region("code", codeLabel(pre, i + 1, code.length))));
    wrapTables(tree);
  };
}

/** Puts each table inside a region that scrolls, at any depth. */
function wrapTables(node: HastNode) {
  node.children?.forEach((child, i) => {
    if (child.tagName === "table") {
      node.children[i] = {
        type: "element",
        tagName: "div",
        properties: region("table", tableLabel(child)),
        children: [child],
      };
    }
    wrapTables(child);
  });
}

/**
 * An article's Markdown body as React elements. It is read as Markdown, not MDX, so `<` and `{` in
 * prose stay text, while inline HTML such as `<kbd>` passes through as elements.
 *
 * The order matters. GitHub's tables and the like are read first. The title goes before anything
 * looks at headings. Figure and Mermaid elements are made in remark, and rehype-raw is told to pass
 * them through untouched, or it fails on them. Slugs, and the regions that hold what scrolls,
 * come after rehype-raw, so a heading, pre or table written as raw HTML gets them too.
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
    rehypePlugins: [[rehypeRaw, { passThrough: nodeTypes }], rehypeSlug, rehypeScrollingRegions],
  });
  const { figurePrefix, headingOffset } = options;
  return <Content components={markdownComponents(options.root, { figurePrefix, headingOffset })} />;
}
