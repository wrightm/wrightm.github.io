import { FIGURE_IMAGE } from "../figures/name";

const WORDS_PER_MINUTE = 200;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
/** An image as Markdown writes it, `![alt](target "title")`, capturing the alt text and the target. */
const IMAGE = /!\[([^\]]*)\]\(([^)\s]*)(?:\s+"[^"]*")?\)/g;

/** The body without its fenced code blocks. A fence that is never closed runs to the end. */
function withoutCode(body: string): string {
  const kept: string[] = [];
  let fence: string | null = null;
  for (const line of body.split("\n")) {
    const opens = FENCE.exec(line);
    if (fence === null) {
      if (opens) fence = opens[1]!;
      else kept.push(line);
    } else if (opens && opens[1]![0] === fence[0] && opens[1]!.length >= fence.length && line.trim() === opens[1]) {
      fence = null;
    }
  }
  return kept.join("\n");
}

/** Minutes to read a body at 200 words a minute, rounded up, at least 1. Code blocks are not counted. */
export function readingMinutes(body: string): number {
  const words = withoutCode(body).match(/\S+/g)?.length ?? 0;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/** How many images in the body are a figure's still (`animations/<name>.svg`). Code blocks are not counted. */
export function figureCount(body: string): number {
  return Array.from(withoutCode(body).matchAll(IMAGE)).filter((image) => FIGURE_IMAGE.test(image[2]!)).length;
}

/** The first figure in a guide's body, as the id its trace has and the alt text it was given, or null when there is none. */
export function firstFigure(guide: { path: string; body: string }): { id: string; alt: string } | null {
  for (const image of withoutCode(guide.body).matchAll(IMAGE)) {
    const name = FIGURE_IMAGE.exec(image[2]!)?.[1];
    if (name !== undefined) return { id: `${guide.path}/${name}`, alt: image[1]! };
  }
  return null;
}
