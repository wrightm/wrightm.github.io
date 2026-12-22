import type { MDXComponents } from "mdx/types";
import { Figure } from "../../components/Figure";
import { Mermaid } from "../../components/Mermaid";

/**
 * The components the remark plugins' elements render as. A Figure reads its trace from `root`, the
 * guides folder its article came from. Nothing else is mapped: the rest of the Markdown renders as
 * the plain HTML elements it names, and none of it renders as a margin note.
 */
export function markdownComponents(root: string): MDXComponents {
  return {
    Figure: ({ id, alt }: { id: string; alt: string }) => <Figure id={id} alt={alt} root={root} />,
    Mermaid,
  };
}
