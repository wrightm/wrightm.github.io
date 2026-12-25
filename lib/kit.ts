import { FIXTURE_GUIDES } from "./figures/load";
import { renderMarkdown } from "./markdown/render";

/** Every building block of the site, in the order the kit page shows them. */
export const KIT_PARTS: readonly string[] = [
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
];

/** The id of a part's heading on the kit page. */
export function kitId(part: string): string {
  return `kit-${part.toLowerCase().replaceAll(" ", "-")}`;
}

/**
 * The Markdown the kit renders through renderMarkdown, for the parts a guide's body is made of, so
 * the kit shows exactly the markup a guide does.
 */
export const KIT_MARKDOWN: Readonly<Record<string, string>> = {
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
  // The experiment's shape from the article template: the question in the summary, then a blank
  // line, so the answer inside is read as Markdown, and a blank line before </details>. A second,
  // short question follows straight after, to show two rows sharing the line between them.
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
};

/** A piece of the kit's Markdown as a guide's body renders it; "kit" starts any error it raises. */
export function renderKitMarkdown(markdown: string) {
  return renderMarkdown(markdown, { path: "kit", root: FIXTURE_GUIDES });
}
