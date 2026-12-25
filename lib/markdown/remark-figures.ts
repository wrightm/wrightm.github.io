import fs from "node:fs";
import type { Image, Nodes, Paragraph, PhrasingContent, Root, RootContent } from "mdast";
import type { MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import { tracePath } from "../figures/load";
import { FIGURE_IMAGE } from "../figures/name";

/** A remark plugin's work on the tree it is given. */
export type Transformer = (tree: Root) => void;

/** The name of the figure an image points at, or null when it is an ordinary image. */
function figureName(node: Nodes): string | null {
  return node.type === "image" ? (FIGURE_IMAGE.exec(node.url)?.[1] ?? null) : null;
}

/** The name of the first figure image anywhere inside `node`, or null when there is none. */
function nestedFigure(node: Nodes): string | null {
  if (!("children" in node)) return null;
  for (const child of node.children) {
    const name = figureName(child) ?? nestedFigure(child);
    if (name) return name;
  }
  return null;
}

/** A run of text beside a figure that holds only spaces and line breaks. */
const blank = (run: PhrasingContent[]) =>
  run.every((node) => node.type === "break" || (node.type === "text" && node.value.trim() === ""));

/**
 * Turns each image of `animations/<name>.svg` into a Figure with the id `<path>/<name>`. A figure
 * stands in a paragraph of its own at the top of the page, so the text either side of it is split
 * into paragraphs; one anywhere else (a list, a quote, a link) fails, as does one with no alt text
 * or with no committed trace under `root`. Each error starts with the page and names the image.
 */
export function remarkFigures(options: { path: string; root: string }): Transformer {
  const fail = (name: string, why: string) => {
    throw new Error(`${options.path}: animations/${name}.svg ${why}`);
  };

  function figure(image: Image, name: string): MdxJsxFlowElement {
    const alt = image.alt?.trim();
    if (!alt) fail(name, "needs alt text: it names the figure for screen readers");
    const id = `${options.path}/${name}`;
    if (!fs.existsSync(tracePath(id, options.root))) {
      fail(name, `has no committed trace (${options.path}/animations/${name}.trace.json)`);
    }
    return {
      type: "mdxJsxFlowElement",
      name: "Figure",
      attributes: [
        { type: "mdxJsxAttribute", name: "id", value: id },
        { type: "mdxJsxAttribute", name: "alt", value: image.alt! },
      ],
      children: [],
    };
  }

  /** Fails when a figure image is inside `node`, which is not a paragraph of its own. */
  function refuseInside(node: Nodes) {
    const name = nestedFigure(node);
    if (name) fail(name, `must stand in a paragraph of its own (it is in a node of type "${node.type}")`);
  }

  /** A paragraph cut at each figure image in it, with any blank run left beside one dropped. */
  function split(paragraph: Paragraph): RootContent[] {
    const out: RootContent[] = [];
    let run: PhrasingContent[] = [];
    const flush = () => {
      if (!blank(run)) out.push({ type: "paragraph", children: run });
      run = [];
    };
    for (const child of paragraph.children) {
      const name = figureName(child);
      if (!name) {
        refuseInside(child);
        run.push(child);
        continue;
      }
      flush();
      out.push(figure(child as Image, name));
    }
    flush();
    return out;
  }

  return (tree) => {
    tree.children = tree.children.flatMap((node) => {
      if (node.type === "paragraph") return split(node);
      refuseInside(node);
      return [node];
    });
  };
}
