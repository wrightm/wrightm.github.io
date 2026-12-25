import type { Library } from "../lib/content/guides";
import { Kicker } from "./Kicker";

/** A series' page: its title and summary, then its parts in order, or a line saying there are none yet. */
export function SeriesView({ series }: { series: Library["series"][number] }) {
  return (
    <>
      <header className="art-head">
        <Kicker>Series</Kicker>
        <h1>{series.title}</h1>
        <p className="lede">{series.summary}</p>
      </header>
      {series.parts.length === 0 ? (
        <p>No part has been published yet.</p>
      ) : (
        <ol className="parts">
          {series.parts.map((part) => (
            <li key={part.path} value={part.part}>
              <a href={part.url}>{part.title}</a>
              <p>{part.summary}</p>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
