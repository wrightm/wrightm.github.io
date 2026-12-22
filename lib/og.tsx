import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Guide, Library } from "./content/guides";
import { kickerOf } from "./content/routes";
import { SITE_NAME } from "./site";
import { TOKENS } from "./tokens";

/** The size a link card is shown at. */
export const OG_SIZE = { width: 1200, height: 630 };

/** Newsreader's weight 500 as a .woff file: the renderer reads that format, not .woff2. */
export const NEWSREADER = path.join(
  process.cwd(),
  "node_modules",
  "@fontsource",
  "newsreader",
  "files",
  "newsreader-latin-500-normal.woff",
);

/** Where a guide's share image is served. */
export function ogImagePath(guide: Guide): string {
  return `/og/${guide.path}/image.png`;
}

/** The params of the share image route: one for each guide, its folders then the file name. */
export function ogParams(library: Library): { slug: string[] }[] {
  return library.all.map((guide) => ({ slug: [...guide.path.split("/"), "image.png"] }));
}

/** A longer title is set smaller, so that it fits the card. */
export function titleSize(title: string): number {
  if (title.length <= 40) return 80;
  return title.length <= 80 ? 64 : 52;
}

/** The share card: the kicker, the title and the site's name, in the site's colours. */
export function OgCard({ title, kicker }: { title: string; kicker: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "72px 80px",
        background: TOKENS.bg,
        color: TOKENS.text,
        fontFamily: FONT.name,
        borderLeft: `16px solid ${TOKENS.accent}`,
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 30,
          fontWeight: 500,
          letterSpacing: "0.09em",
          textTransform: "uppercase",
          color: TOKENS.accent,
        }}
      >
        {kicker}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: titleSize(title),
          fontWeight: 500,
          lineHeight: 1.12,
          letterSpacing: "-0.015em",
          color: TOKENS.text,
        }}
      >
        {title}
      </div>
      <div style={{ display: "flex", fontSize: 32, color: TOKENS.text }}>{SITE_NAME}</div>
    </div>
  );
}

/** The font the card is set in, as the renderer is told of it. */
export const FONT = { name: "Newsreader", weight: 500, style: "normal" } as const;

/** The PNG for the guide a slug names, or a 404 when it names none. */
export async function ogResponse(slug: string[], library: Library, fontFile = NEWSREADER): Promise<Response> {
  const wanted = slug.join("/");
  const guide = library.all.find((g) => `${g.path}/image.png` === wanted);
  if (!guide) return new Response("Not found", { status: 404 });
  return new ImageResponse(<OgCard title={guide.title} kicker={kickerOf(guide, library)} />, {
    ...OG_SIZE,
    fonts: [{ ...FONT, data: fs.readFileSync(fontFile) }],
  });
}
