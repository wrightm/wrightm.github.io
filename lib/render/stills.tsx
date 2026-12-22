import { renderToStaticMarkup } from "react-dom/server";
import { FIGURES } from "../figures/registry";
import { FONT, TOKENS } from "../tokens";
import type { Trace } from "../trace/types";

const MARGIN = 24;
const MIN_WIDTH = 320;
const TITLE_SIZE = 22;
const CAPTION_SIZE = 17.5;
const NOTE_SIZE = 13;
const LINE_GAP = 1.4;
/** A serif character is about half its font size wide; a little over, so a line is never too long. */
const CHAR_EM = 0.55;
const FRAME = 1.5;
const NOTE = "Step through this figure at wrightm.github.io";

/** A word cut into pieces of at most `size` characters, the last one the shortest. */
export function chunks(word: string, size: number): string[] {
  const characters = Array.from(word);
  const pieces: string[] = [];
  for (let at = 0; at < characters.length; at += size) pieces.push(characters.slice(at, at + size).join(""));
  return pieces;
}

/** Words cut into lines of at most `max` characters; a word longer than a line is split. */
export function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.match(/\S+/g) ?? []) {
    // Every piece but the last of a word too long for a line stands alone; the last goes on like a short word.
    const pieces = chunks(word, max);
    const last = pieces.pop()!;
    if (pieces.length > 0) {
      if (line) lines.push(line);
      lines.push(...pieces);
      line = "";
    }
    if (!line) line = last;
    else if (Array.from(line).length + 1 + Array.from(last).length <= max) line = `${line} ${last}`;
    else {
      lines.push(line);
      line = last;
    }
  }
  if (line) lines.push(line);
  return lines;
}

type Block = { lines: string[]; size: number; weight: number; colour: string };

function blockHeight(block: Block): number {
  return block.lines.length * block.size * LINE_GAP;
}

function TextBlock({ block, y }: { block: Block; y: number }) {
  return (
    <text y={y} fontFamily={FONT.serif} fontSize={block.size} fontWeight={block.weight} fill={block.colour}>
      {block.lines.map((line, i) => (
        <tspan key={i} x={0} dy={i === 0 ? block.size : block.size * LINE_GAP}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/** The width and height of a drawing, read from its `viewBox`, which every kind's drawing sets. */
function sizeOf(drawing: Parameters<typeof renderToStaticMarkup>[0], trace: Trace): { width: number; height: number } {
  const box = /viewBox="\S+ \S+ (\S+) (\S+)"/.exec(renderToStaticMarkup(drawing));
  if (!box) throw new Error(`${trace.id}: the drawing has no viewBox to measure it by`);
  return { width: Number(box[1]), height: Number(box[2]) };
}

/**
 * A complete standalone SVG document of a trace's last step: a card inside a thin frame, the
 * title, the figure's own drawing of that step, its caption, and a note that the site has the
 * figure to step through. Notebook colours and the serif stack, no Motion and no ids, so the same
 * trace always gives the same bytes.
 */
export function renderStill(trace: Trace): string {
  const last = trace.steps.length - 1;
  if (last < 0) throw new Error(`${trace.id}: a still needs at least one step`);
  const drawing = FIGURES[trace.kind].drawing(trace, last);
  const picture = sizeOf(drawing, trace);
  const inner = Math.max(MIN_WIDTH, picture.width);
  const fits = (size: number) => Math.floor(inner / (size * CHAR_EM));

  const title: Block = { lines: wrap(trace.title, fits(TITLE_SIZE)), size: TITLE_SIZE, weight: 600, colour: TOKENS.text };
  const caption: Block = {
    lines: wrap(trace.steps[last]!.caption, fits(CAPTION_SIZE)),
    size: CAPTION_SIZE,
    weight: 400,
    colour: TOKENS.text,
  };
  const note: Block = { lines: [NOTE], size: NOTE_SIZE, weight: 400, colour: TOKENS.muted };

  const titleY = 0;
  const pictureY = titleY + blockHeight(title) + 12;
  const captionY = pictureY + picture.height + 14;
  const noteY = captionY + blockHeight(caption) + 10;

  const width = inner + 2 * MARGIN;
  const height = Math.ceil(noteY + blockHeight(note) + 2 * MARGIN);
  const svg = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={trace.title}
    >
      <title>{trace.title}</title>
      <rect
        x={FRAME / 2}
        y={FRAME / 2}
        width={width - FRAME}
        height={height - FRAME}
        fill={TOKENS.card}
        stroke={TOKENS.text}
        strokeWidth={FRAME}
      />
      <g transform={`translate(${MARGIN} ${MARGIN})`}>
        <TextBlock block={title} y={titleY} />
        <svg x={(inner - picture.width) / 2} y={pictureY} width={picture.width} height={picture.height}>
          {drawing}
        </svg>
        <TextBlock block={caption} y={captionY} />
        <TextBlock block={note} y={noteY} />
      </g>
    </svg>
  );
  return `${renderToStaticMarkup(svg)}\n`;
}
