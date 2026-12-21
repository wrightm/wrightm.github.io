/** A step's line of Java with the lines either side, cut on the server from the real file. */
export type Excerpt = { file: string; line: number; start: number; lines: string[] };

/** Lines shown either side of the current one. */
export const CONTEXT_LINES = 3;

const SHOWN = 2 * CONTEXT_LINES + 1;

/**
 * The excerpt for a step, with the current line marked by a 2px accent rule, bold text and hidden
 * text for screen readers, not by colour alone. Keeps its height when a step has no source line.
 * app/global.css holds the look.
 */
export function SourceExcerpt({ excerpt }: { excerpt: Excerpt | null }) {
  const height = { minHeight: `calc(${SHOWN} * 1.5em + 1rem)` };
  if (excerpt === null) {
    return (
      <div className="excerpt">
        <p className="excerpt-file">No line of code for this step.</p>
        <div className="excerpt-empty" style={height} />
      </div>
    );
  }
  return (
    <div className="excerpt">
      <p className="excerpt-file">
        <code>{excerpt.file}</code>, line {excerpt.line}
      </p>
      <pre className="excerpt-code" style={height} tabIndex={0}>
        <code>
          {excerpt.lines.map((text, i) => {
            const number = excerpt.start + i;
            const current = number === excerpt.line;
            return (
              <span key={number} data-current={current ? "true" : undefined} className="excerpt-line">
                {current ? <span className="sr-only">Current line: </span> : null}
                <span className="excerpt-number">{number}</span>
                {text}
              </span>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
