import type { Guide, Library } from "./content/guides";
import { ogImagePath } from "./og";
import { absolute, SITE_NAME } from "./site";

/**
 * The JSON-LD of a guide's page, as text that is safe inside a script tag: every `<` is written
 * as <, so a title holding `</script>` cannot close the tag.
 */
export function articleJsonLd(guide: Guide, library: Library): string {
  const series = library.series.find((s) => s.slug === guide.series);
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.summary,
    datePublished: guide.date,
    author: { "@type": "Person", name: SITE_NAME },
    mainEntityOfPage: absolute(guide.url),
    image: absolute(ogImagePath(guide)),
    ...(series && {
      isPartOf: { "@type": "CreativeWorkSeries", name: series.title, url: absolute(`/guides/${series.slug}/`) },
    }),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
