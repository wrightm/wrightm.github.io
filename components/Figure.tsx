import type { ReactElement } from "react";
import { excerptsOf, loadTrace } from "../lib/figures/load";
import { type FigureMeta, FIGURES } from "../lib/figures/registry";

// Without JavaScript the player cannot step, so this rule hides it and the still and the captions
// show alone. With JavaScript the browser never parses the noscript, so only the player shows.
const NOSCRIPT_RULE = "[data-figure-player]{display:none}";

/**
 * A recorded trace as a figure. Runs on the server at build time: it validates the trace, cuts the
 * excerpts its steps name and ships the browser only what the player draws. Without JavaScript the
 * still shows, with every step's caption under it, each at its step's address.
 *
 * Its name on the page, the figure's id and the start of every step's address, is the last part of
 * its id. `namePrefix` goes before it, for a page that shows two figures of the same name.
 */
export function Figure({
  id,
  alt,
  root,
  link,
  namePrefix = "",
}: {
  id: string;
  alt: string;
  root?: string;
  link?: FigureMeta["link"];
  namePrefix?: string;
}): ReactElement {
  const trace = loadTrace(id, root);
  const kind = FIGURES[trace.kind];
  const name = namePrefix + id.slice(id.lastIndexOf("/") + 1);
  const meta: FigureMeta = { name, title: trace.title, excerpts: excerptsOf(trace, id, root), link };
  const { Player } = kind;
  return (
    <>
      <div data-figure-player="">
        <Player meta={meta} data={kind.prepare(trace) as never} />
      </div>
      <noscript>
        <style>{NOSCRIPT_RULE}</style>
        <img src={`/figures/${id}.svg`} alt={alt} />
        <ol>
          {trace.steps.map((step, i) => (
            <li key={i} id={`${name}-${i + 1}`}>
              {step.caption}
            </li>
          ))}
        </ol>
      </noscript>
    </>
  );
}
