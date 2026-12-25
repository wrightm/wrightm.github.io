import type { Metadata } from "next";
import { RouteView } from "../../../components/RouteView";
import { loadLibrary } from "../../../lib/content/guides";
import { resolve, staticParams } from "../../../lib/content/routes";
import { CONTENT } from "../../../lib/figures/load";
import { routeMetadata } from "../../../lib/metadata";

type Props = { params: Promise<{ slug: string[] }> };

// Only the pages content/ names are built; any other address is the not-found page.
export const dynamicParams = false;

// Every series and guide under content/. loadLibrary checks the whole of content/ first, so
// contradictory content fails `next build` before a page is made.
export function generateStaticParams() {
  return staticParams(loadLibrary());
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const route = resolve(loadLibrary(), (await params).slug);
  return route ? routeMetadata(route) : {};
}

export default async function GuidePage({ params }: Props) {
  return RouteView({ library: loadLibrary(), slug: (await params).slug, root: CONTENT });
}
