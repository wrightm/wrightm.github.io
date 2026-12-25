import type { Root, RootContent } from "mdast";
import { describe, expect, it } from "vitest";
import { remarkMermaid } from "./remark-mermaid";

const CHART = "flowchart LR\n    a -->|sends| b";

function run(...children: RootContent[]): Root {
  const tree: Root = { type: "root", children };
  remarkMermaid()(tree);
  return tree;
}

const mermaid = (chart: string) => ({
  type: "mdxJsxFlowElement",
  name: "Mermaid",
  attributes: [{ type: "mdxJsxAttribute", name: "chart", value: chart }],
  children: [],
});

describe("remarkMermaid", () => {
  it("turns a mermaid code block into a Mermaid element carrying the chart's text", () => {
    expect(run({ type: "code", lang: "mermaid", value: CHART }).children).toEqual([mermaid(CHART)]);
  });

  it.each([["java"], [null], ["Mermaid"], ["mermaidx"]])("leaves a code block in %s alone", (lang) => {
    const before: RootContent = { type: "code", lang, value: CHART };
    expect(run(structuredClone(before)).children).toEqual([before]);
  });

  it("finds a mermaid block at any depth, and keeps its neighbours in order", () => {
    const text: RootContent = { type: "paragraph", children: [{ type: "text", value: "before" }] };
    const tree = run(text, {
      type: "list",
      children: [{ type: "listItem", children: [{ type: "code", lang: "mermaid", value: CHART }] }],
    });
    expect(tree.children).toEqual([text, { type: "list", children: [{ type: "listItem", children: [mermaid(CHART)] }] }]);
  });

  it("leaves inline code that says mermaid alone", () => {
    const before: RootContent = { type: "paragraph", children: [{ type: "inlineCode", value: "mermaid" }] };
    expect(run(structuredClone(before)).children).toEqual([before]);
  });
});
