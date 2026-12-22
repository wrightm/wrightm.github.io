import type { ReactElement } from "react";
import { type Guide, type Library } from "../lib/content/guides";
import type { Home } from "../lib/content/home";
import { kickerOf } from "../lib/content/routes";
import { firstFigure } from "../lib/content/reading";
import { Figure } from "./Figure";
import { SeriesCard } from "./SeriesCard";

/**
 * The homepage: the hero, the latest guide with its first figure, the guides popular on LinkedIn
 * and the series. A section with nothing to show is left out. `nested` is for a page that shows
 * the homepage inside itself, the kit: every heading moves down so that page keeps its one h1,
 * and `hrefOf`, `seriesHref` and `figurePrefix` keep its links and figure names its own.
 */
export function HomeView({
  home,
  library,
  latest,
  root,
  nested = false,
  figurePrefix,
  hrefOf = (guide) => guide.url,
  seriesHref,
}: {
  home: Home;
  library: Library;
  latest: Guide | null;
  root: string;
  nested?: boolean;
  figurePrefix?: string;
  hrefOf?: (guide: Guide) => string;
  seriesHref?: (series: Library["series"][number]) => string;
}): ReactElement {
  const Top = nested ? "h3" : "h1";
  const Sub = nested ? "h3" : "h2";
  const figure = latest ? firstFigure(latest) : null;
  const text = latest?.series ? "Read the part →" : "Read the guide →";
  return (
    <div data-nested={nested ? "" : undefined}>
      <div className="hero">
        <Top>{home.headline}</Top>
        <p>{home.lead}</p>
      </div>
      {latest && (
        <section aria-label="Latest guide" className="home-section">
          <p className="kicker">Latest · {kickerOf(latest, library)}</p>
          <Sub className="latest-title">{latest.title}</Sub>
          {figure ? (
            <Figure
              id={figure.id}
              alt={figure.alt}
              root={root}
              namePrefix={figurePrefix}
              link={{ href: hrefOf(latest), text }}
            />
          ) : (
            <p className="more">
              <a href={hrefOf(latest)}>{text}</a>
            </p>
          )}
        </section>
      )}
      {library.popular.length > 0 && (
        <section aria-labelledby="home-popular" className="home-section">
          <Sub id="home-popular" className="kicker">
            Popular on LinkedIn
          </Sub>
          <ul className="popular">
            {library.popular.map((guide) => (
              <li key={guide.path}>
                <a href={hrefOf(guide)}>{guide.title}</a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {library.series.length > 0 && (
        <section aria-labelledby="home-series" className="home-section">
          <Sub id="home-series" className="kicker">
            Series
          </Sub>
          <div className="series-grid">
            {library.series.map((series) => (
              <SeriesCard key={series.slug} series={series} href={seriesHref?.(series)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
