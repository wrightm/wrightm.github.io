import type { MetadataRoute } from "next";
import type { Library } from "./content/guides";
import { absolute } from "./site";

/** Every page a search engine should know: the fixed pages, each series, then each guide with its date. Never the kit. */
export function sitemapEntries(library: Library): MetadataRoute.Sitemap {
  return [
    ...["/", "/guides/", "/about/"].map((path) => ({ url: absolute(path) })),
    ...library.series.map((series) => ({ url: absolute(`/guides/${series.slug}/`) })),
    ...library.all.map((guide) => ({ url: absolute(guide.url), lastModified: guide.date })),
  ];
}

/** Everything may be crawled but the kit, which is for building the site, not for readers. */
export function robotsRules(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/kit/" }, sitemap: absolute("/sitemap.xml") };
}
