/** The notebook palette, as hex strings. app/global.css repeats each value; tokens.test.ts keeps them equal. */
export const TOKENS = {
  bg: "#f6f8f8",
  card: "#fdfefe",
  text: "#14201f",
  soft: "#33403f",
  muted: "#667574",
  /** Muted text on the code background, a shade darker than `muted` so it passes AA there. */
  mutedOnCode: "#62706f",
  rule: "#d5dedd",
  accent: "#c8401e",
  code: "#edf2f1",
  grid: "#e7eeed",
} as const;

/** Six colours for naming terms in prose and figures: text on its tint. */
export const TERMS = [
  { text: "#b1451b", tint: "#f7e3d8" },
  { text: "#22577a", tint: "#dde9f1" },
  { text: "#397654", tint: "#e0efe6" },
  { text: "#6d4c8f", tint: "#ebe3f2" },
  { text: "#8f2d56", tint: "#f4dfe8" },
  { text: "#16696d", tint: "#d9eeee" },
] as const;

/** Font stacks, each ending in a generic family for the moment before the self-hosted font loads. */
export const FONT = {
  serif: 'Newsreader, Georgia, "Times New Roman", serif',
  sans: '"IBM Plex Sans", system-ui, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
} as const;

/** An sRGB channel from 0 to 1 as light: straight below 0.04045, on a curve above it. */
export function linear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/** The relative luminance of a `#rrggbb` colour, as WCAG 2.1 defines it. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** The WCAG contrast ratio of two `#rrggbb` colours, from 1 to 21, whichever is the text. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}
