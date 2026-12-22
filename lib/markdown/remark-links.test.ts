import type { Paragraph, Root, RootContent } from "mdast";
import { describe, expect, it } from "vitest";
import { remarkLinks } from "./remark-links";

const PAGE = "hash-map";
const GITHUB = "https://github.com/o/r/blob/main/x/";

const link = (url: string): Paragraph => ({
  type: "paragraph",
  children: [{ type: "link", url, children: [{ type: "text", value: "a link" }] }],
});

function run(github: string | undefined, ...children: RootContent[]): Root {
  const tree: Root = { type: "root", children };
  remarkLinks({ path: PAGE, github })(tree);
  return tree;
}

const urlOf = (tree: Root) => (tree.children[0] as { children: { url: string }[] }).children[0]!.url;

describe("remarkLinks", () => {
  it("resolves a relative link against the GitHub base", () => {
    expect(urlOf(run(GITHUB, link("ChainedHashMap.java")))).toBe("https://github.com/o/r/blob/main/x/ChainedHashMap.java");
  });

  it("resolves ../ upward from the GitHub base", () => {
    expect(urlOf(run(GITHUB, link("../../y.md")))).toBe("https://github.com/o/r/blob/y.md");
  });

  it("keeps the fragment of a relative link", () => {
    expect(urlOf(run(GITHUB, link("Bucket.java#L12")))).toBe("https://github.com/o/r/blob/main/x/Bucket.java#L12");
  });

  it.each(["/guides/", "#the-idea", "https://example.org/a", "mailto:someone@example.org", "HTTP://example.org/", "//example.org/a", "s3://bucket/a", "a+b.c-d:x"])(
    "leaves %s alone, with or without a GitHub base",
    (url) => {
      expect(urlOf(run(GITHUB, link(url)))).toBe(url);
      expect(urlOf(run(undefined, link(url)))).toBe(url);
    },
  );

  it("fails, naming the page and the link, on a relative link with no GitHub base", () => {
    expect(() => run(undefined, link("ChainedHashMap.java"))).toThrow(
      new Error('hash-map: the relative link "ChainedHashMap.java" has no GitHub base to resolve it against'),
    );
  });

  it.each(["./a:b.md", "1http://example.org"])("treats %s as relative, since it does not start with a scheme", (url) => {
    expect(() => run(undefined, link(url))).toThrow(`the relative link "${url}"`);
  });

  it("resolves a link's definition, which a reference link uses", () => {
    const tree = run(GITHUB, { type: "definition", identifier: "src", label: "src", url: "Bucket.java" });
    expect(tree.children[0]).toMatchObject({ type: "definition", url: "https://github.com/o/r/blob/main/x/Bucket.java" });
  });

  it("finds links at any depth", () => {
    const tree = run(GITHUB, {
      type: "list",
      children: [{ type: "listItem", children: [link("a.java")] }],
    });
    expect(tree).toMatchObject({
      children: [{ children: [{ children: [{ children: [{ url: "https://github.com/o/r/blob/main/x/a.java" }] }] }] }],
    });
  });

  it("leaves an image alone: a figure's still is not a link", () => {
    const before: RootContent = { type: "paragraph", children: [{ type: "image", url: "animations/put.svg", alt: "alt" }] };
    expect(run(undefined, structuredClone(before)).children).toEqual([before]);
  });
});
