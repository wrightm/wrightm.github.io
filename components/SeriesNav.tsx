import type { ReactElement } from "react";
import type { Guide } from "../lib/content/guides";

/**
 * The foot of a part: Previous and Next, each naming its part, or nothing for a guide with neither,
 * such as one in no series. `hrefOf` is for a page that cannot link to the parts' own pages, such
 * as the kit, which shows fixture parts.
 */
export function SeriesNav({
  previous,
  next,
  hrefOf = (guide) => guide.url,
}: {
  previous: Guide | null;
  next: Guide | null;
  hrefOf?: (guide: Guide) => string;
}): ReactElement | null {
  if (!previous && !next) return null;
  return (
    <nav aria-label="Parts of this series" className="series-nav">
      {previous && (
        <a href={hrefOf(previous)} rel="prev" className="previous">
          <span className="label">Previous</span> <span>{previous.title}</span>
        </a>
      )}
      {next && (
        <a href={hrefOf(next)} rel="next" className="next">
          <span className="label">Next</span> <span>{next.title}</span>
        </a>
      )}
    </nav>
  );
}
