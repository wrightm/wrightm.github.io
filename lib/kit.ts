/** Every building block of the site, in the order the kit page shows them. */
export const KIT_PARTS: readonly string[] = [
  "Header",
  "Kicker",
  "Figure frame",
  "Step caption",
  "Coloured term",
  "Margin note",
  "Code block",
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
