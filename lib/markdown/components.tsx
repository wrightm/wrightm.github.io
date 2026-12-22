import type { MDXComponents } from "mdx/types";
import { type ComponentProps, createElement } from "react";
import { Figure } from "../../components/Figure";
import { Mermaid } from "../../components/Mermaid";

const HEADINGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

/** How the body is drawn on its page: its figures' names prefixed, its headings moved down levels. */
export type BodyOptions = { figurePrefix?: string; headingOffset?: number };

/**
 * The components the remark plugins' elements render as. A Figure reads its trace from `root`, the
 * guides folder its article came from, and its name starts with `figurePrefix`. Nothing else is
 * mapped, so the rest of the Markdown renders as the plain HTML elements it names and none of it as
 * a margin note, except that a `headingOffset` above 0 moves every heading down that many levels,
 * never below h6, for a body shown inside a page that has its own h1.
 */
export function markdownComponents(root: string, { figurePrefix, headingOffset = 0 }: BodyOptions = {}): MDXComponents {
  const components: MDXComponents = {
    Figure: ({ id, alt }: { id: string; alt: string }) => <Figure id={id} alt={alt} root={root} namePrefix={figurePrefix} />,
    Mermaid,
  };
  if (headingOffset > 0) {
    HEADINGS.forEach((tag, i) => {
      const to = HEADINGS[Math.min(i + headingOffset, HEADINGS.length - 1)]!;
      components[tag] = (props: ComponentProps<typeof tag>) => createElement(to, props);
    });
  }
  return components;
}
