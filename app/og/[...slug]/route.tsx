import { loadLibrary } from "../../../lib/content/guides";
import { ogParams, ogResponse } from "../../../lib/og";

// Each guide's share card is drawn once, at build time, to out/og/<path>/image.png.
export const dynamic = "force-static";

export function generateStaticParams() {
  return ogParams(loadLibrary());
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  return ogResponse((await params).slug, loadLibrary());
}
