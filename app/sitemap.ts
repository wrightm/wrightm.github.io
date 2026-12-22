import type { MetadataRoute } from "next";
import { loadLibrary } from "../lib/content/guides";
import { sitemapEntries } from "../lib/crawlers";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries(loadLibrary());
}
