import type { Library } from "../lib/content/guides";
import { SeriesCard } from "./SeriesCard";

/** The guides page: every series as a card, then the guides in no series, newest first. A list that is empty is left out. */
export function GuidesIndex({ library }: { library: Library }) {
  return (
    <main className="wrap">
      <header className="art-head">
        <h1>Guides</h1>
      </header>
      {library.series.length > 0 && (
        <section aria-labelledby="guides-series" className="guides-section">
          <h2 id="guides-series">Series</h2>
          <div className="series-grid">
            {library.series.map((series) => (
              <SeriesCard key={series.slug} series={series} />
            ))}
          </div>
        </section>
      )}
      {library.standalone.length > 0 && (
        <section aria-labelledby="guides-standalone" className="guides-section">
          <h2 id="guides-standalone">Standalone guides</h2>
          <ul className="guide-list">
            {library.standalone.map((guide) => (
              <li key={guide.path}>
                <a href={guide.url}>{guide.title}</a>
                <p>{guide.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
