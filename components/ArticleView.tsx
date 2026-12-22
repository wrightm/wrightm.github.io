import type { ReactElement } from "react";
import { type Guide, type Library, neighbours } from "../lib/content/guides";
import { kickerOf, metaLine, mistakeLink } from "../lib/content/routes";
import { renderMarkdown } from "../lib/markdown/render";
import { Kicker } from "./Kicker";
import { SeriesNav } from "./SeriesNav";

/**
 * A guide as its page shows it: the kicker, the title and the meta line, the body, Previous and Next
 * for a part of a series, and a link to report a mistake. `root` is the guides folder the guide came
 * from, where its figures' traces are.
 *
 * On its own page the title is the h1. Shown inside another page, `heading="h2"` makes it an h2 and
 * moves every heading of the body down a level to match; `figurePrefix` keeps its figures' names
 * apart from the page's own, and `hrefOf` says where Previous and Next link.
 */
export async function ArticleView({
  guide,
  library,
  root,
  heading = "h1",
  figurePrefix,
  hrefOf,
}: {
  guide: Guide;
  library: Library;
  root: string;
  heading?: "h1" | "h2";
  figurePrefix?: string;
  hrefOf?: (guide: Guide) => string;
}): Promise<ReactElement> {
  const Title = heading;
  const nested = heading === "h2";
  const body = await renderMarkdown(guide.body, {
    path: guide.path,
    root,
    github: guide.source,
    figurePrefix,
    headingOffset: nested ? 1 : 0,
  });
  const { previous, next } = neighbours(library, guide);
  return (
    <article data-nested={nested ? "" : undefined}>
      <header className="art-head">
        <Kicker>{kickerOf(guide, library)}</Kicker>
        <Title>{guide.title}</Title>
        <p className="meta">{metaLine(guide)}</p>
      </header>
      <div className="prose">{body}</div>
      <SeriesNav previous={previous} next={next} hrefOf={hrefOf} />
      <footer className="art-foot">
        <p>
          <a href={mistakeLink(guide)}>Spotted a mistake? Tell me.</a>
        </p>
      </footer>
    </article>
  );
}
