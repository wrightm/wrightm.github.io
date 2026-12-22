import { GITHUB, SITE_NAME } from "../site";
import type { Guide, Library } from "./guides";

/** What one page under /guides/ shows: a series' list of parts, or one guide. */
export type Route = { kind: "series"; series: Library["series"][number] } | { kind: "guide"; guide: Guide };

/**
 * Every page under /guides/ and the slug it is built at: each series at its slug, in the order
 * series.yaml declares them, then each guide at its folder's path, newest first. A part's path
 * starts with its series' slug, so a part's page sits under its series' page.
 */
export function routes(library: Library): { slug: string[]; route: Route }[] {
  return [
    ...library.series.map((series) => ({ slug: [series.slug], route: { kind: "series", series } as Route })),
    ...library.all.map((guide) => ({ slug: guide.path.split("/"), route: { kind: "guide", guide } as Route })),
  ];
}

/** The page a slug names, or null when it names none. */
export function resolve(library: Library, slug: string[]): Route | null {
  const wanted = slug.join("/");
  return routes(library).find((r) => r.slug.join("/") === wanted)?.route ?? null;
}

/**
 * The params `generateStaticParams` gives the catch-all route. A static export fails on a dynamic
 * route with no page to build, and says little about why, so an empty list fails here instead.
 */
export function staticParams(library: Library): { slug: string[] }[] {
  const params = routes(library).map(({ slug }) => ({ slug }));
  if (params.length === 0) {
    throw new Error(
      "content/: no series and no guide, so /guides/[...slug]/ has no page to build. Declare a series in series.yaml or add a guide.",
    );
  }
  return params;
}

/** The page's title: the series' or the guide's. */
export function titleOf(route: Route): string {
  return route.kind === "series" ? route.series.title : route.guide.title;
}

/** The line above a guide's title: its series and part, or Guide for one in no series. */
export function kickerOf(guide: Guide, library: Library): string {
  const series = library.series.find((s) => s.slug === guide.series);
  return series ? `${series.title} · Part ${guide.part}` : "Guide";
}

/** The line under a guide's title: who wrote it, how long it takes and how many figures it has. */
export function metaLine(guide: Guide): string {
  const parts = [SITE_NAME, `${guide.minutes} minute read`];
  if (guide.figures > 0) parts.push(`${guide.figures} ${guide.figures === 1 ? "figure" : "figures"} to step through`);
  return parts.join(" · ");
}

/** A new issue on the site's repository, its title naming the guide. */
export function mistakeLink(guide: Guide): string {
  return `${GITHUB}/wrightm.github.io/issues/new?title=${encodeURIComponent(`Mistake in: ${guide.title}`)}`;
}
