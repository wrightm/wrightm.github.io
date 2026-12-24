import { describe, expect, it } from "vitest";
import { KIT_MARKDOWN, KIT_PARTS, kitId, renderKitMarkdown } from "./kit";

describe("the kit's parts", () => {
  it("lists every building block of the site, in the order the kit shows them", () => {
    expect(KIT_PARTS).toEqual([
      "Header",
      "Kicker",
      "Figure frame",
      "Step caption",
      "Coloured term",
      "Margin note",
      "Code block",
      "List",
      "Hidden answer",
      "Source excerpt",
      "Series card",
      "Series navigation",
      "Diagram",
      "A part page",
      "Homepage",
    ]);
  });
});

describe("a part's id", () => {
  it("is its name in lower case with hyphens, and starts with kit-", () => {
    expect(kitId("Coloured term")).toBe("kit-coloured-term");
    expect(kitId("Code block")).toBe("kit-code-block");
    expect(kitId("Header")).toBe("kit-header");
  });

  it("is different for every part", () => {
    expect(new Set(KIT_PARTS.map(kitId)).size).toBe(KIT_PARTS.length);
  });
});

describe("the kit's Markdown", () => {
  it("is a code block and a table with code in a cell for the code block part, lists for the list part, and the template's experiment then a second question for the hidden answers, so the kit shows what a guide renders", () => {
    expect(KIT_MARKDOWN).toEqual({
      "Code block": [
        "```java",
        "int mid = lo + (hi - lo) / 2;",
        "```",
        "",
        "| Operation | Cost |",
        "| - | - |",
        "| Look up a key | O(1) on average |",
        "| Pick its bucket with `hash & (table.length - 1)` | O(1) |",
        "| Walk every key | O(n) |",
        "",
      ].join("\n"),
      List: [
        "A bulleted list, with a numbered list inside it:",
        "",
        "- Hash the key.",
        "- Pick its bucket:",
        "  1. mask the hash to the table's length;",
        "  2. walk the chain there.",
        "- Return the value.",
        "",
        "A numbered list:",
        "",
        "1. Put the key.",
        "2. Grow the table when it passes its threshold.",
        "",
      ].join("\n"),
      "Hidden answer": [
        "**The experiment.** Search a sorted list of keys by halving it, and count the probes each search makes.",
        "",
        "<details>",
        "<summary>Before you look: how many probes does a list of a thousand keys need, at most?</summary>",
        "",
        "**The result.** Ten. Each probe halves what is left, so the count grows by one each time the list doubles.",
        "",
        "| Keys | Probes at most |",
        "| - | - |",
        "| 1,000 | 10 |",
        "| 1,000,000 | 20 |",
        "",
        "```java",
        "int mid = lo + (hi - lo) / 2;",
        "```",
        "",
        "**The limits.** The keys must stay sorted, and a list that changes often pays for that on every insert.",
        "",
        "</details>",
        "",
        "<details>",
        "<summary>Why does the middle use lo + (hi - lo) / 2 rather than (lo + hi) / 2?</summary>",
        "",
        "Because `lo + hi` can pass the largest `int` and wrap round to a negative index. `hi - lo` never does.",
        "",
        "</details>",
        "",
      ].join("\n"),
    });
  });
});

describe("rendering the kit's Markdown", () => {
  it("names the kit at the start of any error", async () => {
    await expect(renderKitMarkdown("[a](b.md)")).rejects.toThrow('kit: the relative link "b.md"');
  });
});
