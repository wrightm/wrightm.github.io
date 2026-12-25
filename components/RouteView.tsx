import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import type { Library } from "../lib/content/guides";
import { resolve } from "../lib/content/routes";
import { articleJsonLd } from "../lib/structured-data";
import { ArticleView } from "./ArticleView";
import { JsonLd } from "./JsonLd";
import { SeriesView } from "./SeriesView";

/** The page a slug under /guides/ names, in the text column: a series' page or a guide's. */
export async function RouteView({
  library,
  slug,
  root,
}: {
  library: Library;
  slug: string[];
  root: string;
}): Promise<ReactElement> {
  const route = resolve(library, slug);
  if (!route) notFound();
  return (
    <main className="wrap">
      {route.kind === "series" ? (
        <SeriesView series={route.series} />
      ) : (
        <>
          {await ArticleView({ guide: route.guide, library, root })}
          <JsonLd json={articleJsonLd(route.guide, library)} />
        </>
      )}
    </main>
  );
}
