import fs from "node:fs";
import path from "node:path";
import type { Image, Paragraph, Root, RootContent } from "mdast";
import { beforeAll, describe, expect, it } from "vitest";
import { tempDir } from "../../test/temp";
import { remarkFigures } from "./remark-figures";

// A guides root with one committed trace, at <path>/animations/put.trace.json.
const PAGE = "example/first-part";
let root: string;

beforeAll(() => {
  root = tempDir("remark-figures");
  fs.mkdirSync(path.join(root, PAGE, "animations"), { recursive: true });
  fs.writeFileSync(path.join(root, PAGE, "animations", "put.trace.json"), "{}");
});

const image = (url: string, alt: string): Image => ({ type: "image", url, alt });
const paragraph = (...children: Paragraph["children"]): Paragraph => ({ type: "paragraph", children });

function run(...children: RootContent[]): Root {
  const tree: Root = { type: "root", children };
  remarkFigures({ path: PAGE, root })(tree);
  return tree;
}

const figure = (id: string, alt: string) => ({
  type: "mdxJsxFlowElement",
  name: "Figure",
  attributes: [
    { type: "mdxJsxAttribute", name: "id", value: id },
    { type: "mdxJsxAttribute", name: "alt", value: alt },
  ],
  children: [],
});

describe("remarkFigures", () => {
  it("turns an animations/put.svg image into a Figure named for the page and the figure", () => {
    const tree = run(paragraph(image("animations/put.svg", 'Five puts: "alice" & <bob>')));
    expect(tree.children).toEqual([figure("example/first-part/put", 'Five puts: "alice" & <bob>')]);
  });

  it("keeps the text around a figure in paragraphs of its own", () => {
    const tree = run(
      paragraph({ type: "text", value: "Before " }, image("animations/put.svg", "alt"), { type: "text", value: " after" }),
    );
    expect(tree.children).toEqual([
      paragraph({ type: "text", value: "Before " }),
      figure("example/first-part/put", "alt"),
      paragraph({ type: "text", value: " after" }),
    ]);
  });

  it("leaves an ordinary image untouched", () => {
    const before = paragraph(image("diagram.png", "a diagram"));
    expect(run(structuredClone(before)).children).toEqual([before]);
  });

  it.each(["", "   "])("fails, naming the page and the image, when the alt text is %j", (alt) => {
    expect(() => run(paragraph(image("animations/put.svg", alt)))).toThrow(
      new Error("example/first-part: animations/put.svg needs alt text: it names the figure for screen readers"),
    );
  });

  it("fails the same way when a figure image has no alt at all", () => {
    expect(() => run(paragraph({ type: "image", url: "animations/put.svg" }))).toThrow(
      new Error("example/first-part: animations/put.svg needs alt text: it names the figure for screen readers"),
    );
  });

  it("fails, naming the page and the image, when the figure has no committed trace under the root", () => {
    expect(() => run(paragraph(image("animations/missing.svg", "alt")))).toThrow(
      new Error("example/first-part: animations/missing.svg has no committed trace (example/first-part/animations/missing.trace.json)"),
    );
  });

  it("looks for the trace under the root it is given, not under the site's content", () => {
    const tree: Root = { type: "root", children: [paragraph(image("animations/put.svg", "alt"))] };
    expect(() => remarkFigures({ path: PAGE, root: tempDir("remark-figures-empty") })(tree)).toThrow(
      "has no committed trace",
    );
  });

  it("finds a figure written with a path before animations/ and a fragment after it", () => {
    const tree = run(paragraph(image("../first-part/animations/put.svg#start", "alt")));
    expect(tree.children).toEqual([figure("example/first-part/put", "alt")]);
  });

  it.each([
    ["list", { type: "list", children: [{ type: "listItem", children: [paragraph(image("animations/put.svg", "alt"))] }] }],
    ["blockquote", { type: "blockquote", children: [paragraph(image("animations/put.svg", "alt"))] }],
    ["link", paragraph({ type: "link", url: "x", children: [image("animations/put.svg", "alt")] })],
    ["emphasis", paragraph({ type: "emphasis", children: [image("animations/put.svg", "alt")] })],
  ] as [string, RootContent][])("fails, naming the page and the image, when a figure is inside a %s", (where, node) => {
    expect(() => run(node)).toThrow(
      new Error(`example/first-part: animations/put.svg must stand in a paragraph of its own (it is in a node of type "${where}")`),
    );
  });

  it("finds a figure in a later child of a node, not only the first", () => {
    const quote: RootContent = {
      type: "blockquote",
      children: [paragraph({ type: "text", value: "first" }), paragraph(image("animations/put.svg", "alt"))],
    };
    expect(() => run(quote)).toThrow('animations/put.svg must stand in a paragraph of its own (it is in a node of type "blockquote")');
  });

  it("leaves a list, a blockquote and a link with no figure in them alone", () => {
    const before: RootContent[] = [
      { type: "list", children: [{ type: "listItem", children: [paragraph({ type: "text", value: "item" })] }] },
      { type: "blockquote", children: [paragraph(image("diagram.png", "a diagram"))] },
      paragraph({ type: "link", url: "x", children: [{ type: "text", value: "link" }] }),
    ];
    expect(run(...structuredClone(before)).children).toEqual(before);
  });

  it("drops a run of only spaces and line breaks left beside a figure", () => {
    const tree = run(
      paragraph({ type: "text", value: "  " }, { type: "break" }, image("animations/put.svg", "alt"), { type: "text", value: "\n" }),
    );
    expect(tree.children).toEqual([figure("example/first-part/put", "alt")]);
  });

  it("keeps a run that holds a break and some text", () => {
    const tree = run(paragraph({ type: "break" }, { type: "text", value: "x" }, image("animations/put.svg", "alt")));
    expect(tree.children).toEqual([
      paragraph({ type: "break" }, { type: "text", value: "x" }),
      figure("example/first-part/put", "alt"),
    ]);
  });

  it("keeps two figures in one paragraph as two figures", () => {
    const tree = run(paragraph(image("animations/put.svg", "one"), image("animations/put.svg", "two")));
    expect(tree.children).toEqual([figure("example/first-part/put", "one"), figure("example/first-part/put", "two")]);
  });

  it.each(["animations/put.png", "animations/sub/put.svg", "myanimations/put.svg", "animations/put.svg.png"])(
    "leaves %s alone, since it is not a figure",
    (url) => {
      const before = paragraph(image(url, "alt"));
      expect(run(structuredClone(before)).children).toEqual([before]);
    },
  );

  it("leaves a plain link to a figure's still alone, since it is a link and not a figure", () => {
    const before = paragraph({ type: "link", url: "animations/put.svg", children: [{ type: "text", value: "still" }] });
    expect(run(structuredClone(before)).children).toEqual([before]);
  });

  it("keeps the blocks before and after a figure's paragraph in order", () => {
    const heading: RootContent = { type: "heading", depth: 2, children: [{ type: "text", value: "H" }] };
    const code: RootContent = { type: "code", value: "x" };
    const tree = run(heading, paragraph(image("animations/put.svg", "alt")), code);
    expect(tree.children).toEqual([heading, figure("example/first-part/put", "alt"), code]);
  });
});
