import type { Library } from "../lib/content/guides";

type Series = Library["series"][number];

/** What a series' card says under its title: how many parts are out, or that the first is coming. */
export function seriesStatus(series: Series): string {
  const count = series.parts.length;
  if (count === 0) return "In progress, first part coming";
  return `${count} ${count === 1 ? "part" : "parts"} published · in progress`;
}

/**
 * A series as a card: its title, linking to its page, and how far it has got. `href` is for a page
 * that cannot link to the series' own page, such as the kit, which shows a fixture series.
 */
export function SeriesCard({ series, href = `/guides/${series.slug}/` }: { series: Series; href?: string }) {
  return (
    <div className="series-card">
      <h3>
        <a href={href}>{series.title}</a>
      </h3>
      <p>{seriesStatus(series)}</p>
    </div>
  );
}
