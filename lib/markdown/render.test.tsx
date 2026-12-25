// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FIXTURES, loadLibrary } from "../content/guides";
import { FIXTURE_GUIDES } from "../figures/load";
import { renderMarkdown } from "./render";

const OPTIONS = { path: "example/first-part", root: FIXTURE_GUIDES };
const ALT = "An eight-bucket hash table taking five puts";

/** The page a Markdown body renders to, parsed as the browser would read it. */
async function page(body: string, options: Parameters<typeof renderMarkdown>[1] = OPTIONS) {
  const markup = renderToStaticMarkup(await renderMarkdown(body, options));
  return new DOMParser().parseFromString(`<body>${markup}</body>`, "text/html").body;
}

describe("renderMarkdown", () => {
  it("keeps < and { in prose as text", async () => {
    const body = await page("a < b and {x}");
    expect(body.innerHTML).toBe("<p>a &lt; b and {x}</p>");
    expect(body.textContent).toBe("a < b and {x}");
  });

  it("passes inline HTML such as <kbd> through as an element", async () => {
    const body = await page("Press <kbd>K</kbd> to step.");
    expect(body.querySelector("p > kbd")!.textContent).toBe("K");
  });

  it("keeps a figure, a <kbd> and text with < and { in the same document", async () => {
    const body = await page(`Press <kbd>K</kbd> when a < b and {x}.\n\n![${ALT}](animations/put.svg)\n\nAfter.\n`);
    expect(body.querySelector("p > kbd")!.textContent).toBe("K");
    expect(body.querySelector("p")!.textContent).toBe("Press K when a < b and {x}.");
    expect(body.querySelector("[data-figure-player] figure#put")).not.toBeNull();
    expect(body.querySelector("noscript img")!.getAttribute("src")).toBe("/figures/example/first-part/put.svg");
    expect(body.querySelector("noscript img")!.getAttribute("alt")).toBe(ALT);
    expect(body.lastElementChild!.outerHTML).toBe("<p>After.</p>");
  });

  it("turns a figure image into a Figure read from the root the page was loaded from", async () => {
    const body = await page(`![${ALT}](animations/put.svg)`);
    expect(Array.from(body.children, (el) => el.tagName)).toEqual(["DIV", "NOSCRIPT"]);
    expect(body.querySelector("figure")!.getAttribute("aria-label")).toBe("Figure: Five puts into an eight-bucket table");
  });

  it.each([
    ["with no alt text", "![](animations/put.svg)", "example/first-part: animations/put.svg needs alt text"],
    ["with no committed trace", "![alt](animations/gone.svg)", "example/first-part: animations/gone.svg has no committed trace"],
    ["inside a list", "- ![alt](animations/put.svg)", "example/first-part: animations/put.svg must stand in a paragraph of its own"],
  ])("fails on a figure image %s, naming the page and the image", async (_name, body, message) => {
    await expect(renderMarkdown(body, OPTIONS)).rejects.toThrow(message);
  });

  it("turns a mermaid block into a Mermaid diagram, whose source shows until the browser draws it", async () => {
    const body = await page("```mermaid\nflowchart LR\n    a -->|sends| b\n```\n");
    expect(body.innerHTML).toBe(
      '<pre class="mermaid-source" role="region" aria-label="Diagram source" tabindex="0">flowchart LR\n    a --&gt;|sends| b</pre>',
    );
  });

  it("keeps any other code block as pre > code, with its language, as a named region reached by Tab so a reader on a keyboard can scroll it", async () => {
    const body = await page("```java\nint a = b < c ? 1 : 2;\n```\n");
    expect(body.innerHTML).toBe(
      '<pre data-scroll="code" role="region" aria-label="Code block: java" tabindex="0"><code class="language-java">int a = b &lt; c ? 1 : 2;\n</code></pre>',
    );
  });

  it("names a code block with no language a code block", async () => {
    const body = await page("```\na\n```\n");
    expect(body.innerHTML).toBe('<pre data-scroll="code" role="region" aria-label="Code block" tabindex="0"><code>a\n</code></pre>');
  });

  // A screen reader lists regions by name, so a page of several code blocks named alike gives a list
  // of one name repeated. Each is numbered, in the order of the page, wherever it stands.
  it("numbers the code blocks when a body has more than one, in the order they stand, inside lists too", async () => {
    const body = await page("```java\na\n```\n\n- one\n\n  ```\n  b\n  ```\n\n<pre>c</pre>\n\n```py\nd\n```\n");
    expect(Array.from(body.querySelectorAll("pre"), (pre) => pre.getAttribute("aria-label"))).toEqual([
      "Code block 1 of 4: java",
      "Code block 2 of 4",
      "Code block 3 of 4",
      "Code block 4 of 4: py",
    ]);
  });

  it("counts no Mermaid source among the code blocks", async () => {
    const body = await page("```mermaid\nflowchart LR\n    a --> b\n```\n\n```java\na\n```\n");
    expect(body.querySelector("pre[data-scroll]")!.getAttribute("aria-label")).toBe("Code block: java");
  });

  it("names a code block by the class that gives its language, whatever other classes its code carries", async () => {
    const body = await page('<pre><code class="x language-py">a</code></pre>\n');
    expect(body.querySelector("pre")!.getAttribute("aria-label")).toBe("Code block: py");
  });

  it("reaches by Tab a code block wherever it stands, inside a list or a quotation as well", async () => {
    const body = await page("- one\n\n  ```\n  a\n  ```\n\n> ```\n> b\n> ```\n");
    expect(Array.from(body.querySelectorAll("pre"), (pre) => [pre.parentElement!.tagName, pre.getAttribute("tabindex")])).toEqual([
      ["LI", "0"],
      ["BLOCKQUOTE", "0"],
    ]);
    expect(body.querySelectorAll("[tabindex]")).toHaveLength(2);
  });

  it("names a pre written as raw HTML a code block too, keeping its own attributes", async () => {
    const body = await page('<pre class="out">a</pre>\n');
    const pre = body.querySelector("pre")!;
    expect(Array.from(pre.attributes, (a) => [a.name, a.value])).toEqual([
      ["class", "out"],
      ["data-scroll", "code"],
      ["role", "region"],
      ["aria-label", "Code block"],
      ["tabindex", "0"],
    ]);
    expect(pre.textContent).toBe("a");
  });

  it("resolves a relative link against the GitHub base", async () => {
    const body = await page("[the code](ChainedHashMap.java) and [up](../../y.md)", {
      ...OPTIONS,
      github: "https://github.com/o/r/blob/main/x/",
    });
    expect(Array.from(body.querySelectorAll("a"), (a) => a.getAttribute("href"))).toEqual([
      "https://github.com/o/r/blob/main/x/ChainedHashMap.java",
      "https://github.com/o/r/blob/y.md",
    ]);
  });

  it("fails on a relative link without a GitHub base, naming the page and the link", async () => {
    await expect(renderMarkdown("[the code](ChainedHashMap.java)", OPTIONS)).rejects.toThrow(
      'example/first-part: the relative link "ChainedHashMap.java"',
    );
  });

  it("gives headings slug ids, so in-page links resolve", async () => {
    const body = await page("## The idea\n\nSee [the idea](#the-idea).\n\n### The idea\n\n<h2>Raw heading</h2>\n");
    expect(Array.from(body.querySelectorAll("h2, h3"), (h) => h.id)).toEqual(["the-idea", "the-idea-1", "raw-heading"]);
    expect(body.querySelector("a")!.getAttribute("href")).toBe("#the-idea");
  });

  it("drops the first # heading, since the page prints the title itself, and keeps any later one", async () => {
    const body = await page("Intro.\n\n# Title\n\n## Part\n\n# Second\n");
    expect(Array.from(body.children, (el) => el.outerHTML)).toEqual([
      "<p>Intro.</p>",
      '<h2 id="part">Part</h2>',
      '<h1 id="second">Second</h1>',
    ]);
  });

  it("drops a # heading that opens the body", async () => {
    const body = await page("# Title\n\nFirst.\n");
    expect(body.innerHTML).toBe("<p>First.</p>");
  });

  it("keeps everything when there is no # heading", async () => {
    const body = await page("## Part\n\nLast.\n");
    expect(Array.from(body.children, (el) => el.outerHTML)).toEqual(['<h2 id="part">Part</h2>', "<p>Last.</p>"]);
  });

  it("reads tables", async () => {
    const body = await page("| a | b |\n| - | - |\n| 1 | 2 |\n");
    expect(Array.from(body.querySelectorAll("td"), (td) => td.textContent)).toEqual(["1", "2"]);
  });

  it("leaves a table a table, inside a region named by its column headings that scrolls and is reached by Tab", async () => {
    const body = await page("| a | `b` c |\n| - | - |\n| 1 | 2 |\n");
    const region = body.firstElementChild!;
    expect(Array.from(region.attributes, (a) => [a.name, a.value])).toEqual([
      ["data-scroll", "table"],
      ["role", "region"],
      ["aria-label", "Table: a, b c"],
      ["tabindex", "0"],
    ]);
    expect(Array.from(region.children, (el) => el.outerHTML.slice(0, 7))).toEqual(["<table>"]);
    expect(body.querySelectorAll("[tabindex]")).toHaveLength(1);
  });

  it("wraps a table written as raw HTML, and names one with no headings a table", async () => {
    const body = await page("<table><tr><td>1</td></tr></table>\n\n> | a |\n> | - |\n> | 1 |\n");
    expect(Array.from(body.querySelectorAll("[data-scroll]"), (el) => [el.parentElement!.tagName, el.getAttribute("aria-label")])).toEqual([
      ["BODY", "Table"],
      ["BLOCKQUOTE", "Table: a"],
    ]);
    expect(Array.from(body.querySelectorAll("table"), (t) => t.parentElement!.getAttribute("data-scroll"))).toEqual(["table", "table"]);
  });

  it("renders the fixture guide with its figure", async () => {
    const guide = loadLibrary(FIXTURES).all.find((g) => g.path === "example/first-part")!;
    const body = await page(guide.body, { path: guide.path, root: FIXTURE_GUIDES });
    expect(Array.from(body.querySelectorAll("h2"), (h) => h.id)).toEqual(["a-figure", "some-prose"]);
    expect(body.querySelectorAll("[data-figure-player] figure")).toHaveLength(1);
  });

  it("moves the body's headings down a level when asked, raw HTML headings and ids included", async () => {
    const body = await page("Intro.\n\n# Title\n\n## Part\n\n### Sub\n\n<h2>Raw</h2>\n\n# Second\n", { ...OPTIONS, headingOffset: 1 });
    expect(Array.from(body.querySelectorAll("h1, h2, h3, h4"), (h) => h.outerHTML)).toEqual([
      '<h3 id="part">Part</h3>',
      '<h4 id="sub">Sub</h4>',
      '<h3 id="raw">Raw</h3>',
      '<h2 id="second">Second</h2>',
    ]);
  });

  it("prefixes a figure's name when asked", async () => {
    const body = await page(`![${ALT}](animations/put.svg)`, { ...OPTIONS, figurePrefix: "part-" });
    expect(body.querySelector("figure")!.id).toBe("part-put");
    expect(body.querySelector("noscript li")!.id).toBe("part-put-1");
  });
});

// The two shapes an article writes a hidden answer in: the experiment's question, with the result
// and its limits behind it, and the numbered questions of "Check your understanding".
describe("renderMarkdown, for a hidden answer", () => {
  const EXPERIMENT = [
    "**The experiment.** Count the probes a search makes.",
    "",
    "<details>",
    "<summary>Before you look: how many probes for a thousand keys?</summary>",
    "",
    "**The result.** Ten at most.",
    "",
    "| Keys | Probes |",
    "| - | - |",
    "| 1000 | 10 |",
    "",
    "```java",
    "int mid = lo + (hi - lo) / 2;",
    "```",
    "",
    "**The limits.** Only for sorted keys.",
    "",
    "</details>",
    "",
  ].join("\n");

  it("renders one details with one summary whose text is the question, closed", async () => {
    const body = await page(EXPERIMENT);
    const details = body.querySelectorAll("details");
    expect(details).toHaveLength(1);
    expect(details[0]!.hasAttribute("open")).toBe(false);
    const summaries = details[0]!.querySelectorAll("summary");
    expect(summaries).toHaveLength(1);
    expect(details[0]!.firstElementChild).toBe(summaries[0]);
    expect(summaries[0]!.textContent).toBe("Before you look: how many probes for a thousand keys?");
    expect(body.querySelector("p")!.textContent).toBe("The experiment. Count the probes a search makes.");
  });

  it("reads the Markdown inside it: its paragraphs, its table in a region that scrolls, and its code as the site's code block", async () => {
    const details = (await page(EXPERIMENT)).querySelector("details")!;
    expect(Array.from(details.querySelectorAll(":scope > p > strong"), (s) => s.textContent)).toEqual(["The result.", "The limits."]);
    const region = details.querySelector(':scope > [data-scroll="table"]')!;
    expect(region.getAttribute("aria-label")).toBe("Table: Keys, Probes");
    expect(Array.from(region.querySelectorAll("td"), (td) => td.textContent)).toEqual(["1000", "10"]);
    expect(details.querySelector(":scope > pre")!.outerHTML).toBe(
      '<pre data-scroll="code" role="region" aria-label="Code block: java" tabindex="0"><code class="language-java">int mid = lo + (hi - lo) / 2;\n</code></pre>',
    );
  });

  it("still renders a details, without throwing, when the blank line after </summary> is missing", async () => {
    const body = await page(EXPERIMENT.replace("</summary>\n\n", "</summary>\n"));
    const details = body.querySelectorAll("details");
    expect(details).toHaveLength(1);
    expect(details[0]!.querySelector("summary")!.textContent).toBe("Before you look: how many probes for a thousand keys?");
  });

  it("renders each numbered question of Check your understanding as a details of its own", async () => {
    const block = (n: number) => [`<details>`, `<summary>${n}. Question ${n}?</summary>`, "", `Answer ${n}.`, "", "</details>", ""];
    const body = await page(["## Check your understanding", "", ...[1, 2, 3].flatMap(block)].join("\n"));
    expect(Array.from(body.querySelectorAll("details"), (d) => [d.querySelector("summary")!.textContent, d.querySelector("p")!.textContent])).toEqual([
      ["1. Question 1?", "Answer 1."],
      ["2. Question 2?", "Answer 2."],
      ["3. Question 3?", "Answer 3."],
    ]);
  });
});
