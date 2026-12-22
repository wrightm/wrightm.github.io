import type { Metadata } from "next";
import type { Guide } from "./content/guides";
import type { Route } from "./content/routes";
import { titleOf } from "./content/routes";
import { OG_SIZE, ogImagePath } from "./og";
import { absolute, FEED_PATH, SITE_NAME } from "./site";

/** The page's own address as canonical, and a link to the feed. Absolute, so the trailing slash is only where it is written. */
export function alternatesFor(path: string): NonNullable<Metadata["alternates"]> {
  return { canonical: absolute(path), types: { "application/atom+xml": absolute(FEED_PATH) } };
}

/** A guide's page: its raw title (the framework escapes it), its summary, its address and its share card. */
export function pageMetadata(guide: Guide): Metadata {
  return {
    title: guide.title,
    description: guide.summary,
    alternates: alternatesFor(guide.url),
    openGraph: {
      type: "article",
      title: guide.title,
      description: guide.summary,
      url: absolute(guide.url),
      siteName: SITE_NAME,
      publishedTime: guide.date,
      authors: [SITE_NAME],
      images: [{ url: absolute(ogImagePath(guide)), ...OG_SIZE, alt: guide.title }],
    },
  };
}

/** The metadata of a page under /guides/. */
export function routeMetadata(route: Route): Metadata {
  if (route.kind === "guide") return pageMetadata(route.guide);
  return {
    title: titleOf(route),
    description: route.series.summary,
    alternates: alternatesFor(`/guides/${route.series.slug}/`),
  };
}
