import { loadFont, type LoadFontOptions } from "@remotion/fonts";
import mono400 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2";
import mono700 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-700-normal.woff2";
import sans400 from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2";
import serif400 from "@fontsource/newsreader/files/newsreader-latin-400-normal.woff2";
import serif600 from "@fontsource/newsreader/files/newsreader-latin-600-normal.woff2";

/**
 * The faces the video draws in, from the same font packages the site serves. Each family is the
 * first name in its stack in lib/tokens.ts. Remotion renders in a headless browser that has none
 * of them, so without this every frame would fall back to a system font.
 */
export const FACES = [
  { family: "Newsreader", weight: "400", url: serif400 },
  { family: "Newsreader", weight: "600", url: serif600 },
  { family: "IBM Plex Sans", weight: "400", url: sans400 },
  { family: "IBM Plex Mono", weight: "400", url: mono400 },
  // The drawing sets the node being put in bold.
  { family: "IBM Plex Mono", weight: "700", url: mono700 },
];

/** Loads every face. Remotion waits for each before it draws a frame. */
export function loadFonts(load: (options: LoadFontOptions) => Promise<void> = loadFont): Promise<unknown> {
  return Promise.all(FACES.map((face) => load({ ...face, style: "normal", format: "woff2" })));
}
