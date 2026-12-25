import type { Nodes } from "mdast";
import type { MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import type { Transformer } from "./remark-figures";

/** Replaces every mermaid block below `node` with a Mermaid element that carries the chart's text. */
function walk(node: Nodes): void {
  if (!("children" in node)) return;
  node.children = node.children.map((child) => {
    if (child.type !== "code" || child.lang !== "mermaid") {
      walk(child);
      return child;
    }
    const mermaid: MdxJsxFlowElement = {
      type: "mdxJsxFlowElement",
      name: "Mermaid",
      attributes: [{ type: "mdxJsxAttribute", name: "chart", value: child.value }],
      children: [],
    };
    return mermaid;
  }) as typeof node.children;
}

/** Turns each ```mermaid block into a Mermaid element, which draws the chart in the browser. */
export function remarkMermaid(): Transformer {
  return walk;
}
