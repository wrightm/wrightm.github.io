/** A script of structured data. `json` must already have its `<` escaped, as `articleJsonLd` does. */
export function JsonLd({ json }: { json: string }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
