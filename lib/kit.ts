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
};

/** A piece of the kit's Markdown as a guide's body renders it; "kit" starts any error it raises. */
export function renderKitMarkdown(markdown: string) {
  return renderMarkdown(markdown, { path: "kit", root: FIXTURE_GUIDES });
}
