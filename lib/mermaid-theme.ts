import type { MermaidConfig } from "mermaid";
import { FONT, TOKENS } from "./tokens";

/**
 * How Mermaid draws the site's diagrams: its plain base theme with every colour taken from the
 * site's tokens, set in the site's sans. Strict security keeps a chart from running scripts or
 * links of its own, and nothing is drawn until the Mermaid component asks.
 *
 * The box kinds (person, internal, external, store, queue) are styled in global.css instead,
 * since Mermaid's theme has no colour for a class of box.
 */
export const MERMAID_CONFIG: MermaidConfig = {
  startOnLoad: false,
  theme: "base",
  securityLevel: "strict",
  fontFamily: FONT.sans,
  themeVariables: {
    fontFamily: FONT.sans,
    background: TOKENS.bg,
    primaryColor: TOKENS.card,
    primaryTextColor: TOKENS.text,
    primaryBorderColor: TOKENS.text,
    secondaryColor: TOKENS.code,
    tertiaryColor: TOKENS.bg,
    lineColor: TOKENS.text,
    textColor: TOKENS.text,
    titleColor: TOKENS.text,
    edgeLabelBackground: TOKENS.bg,
    clusterBkg: TOKENS.bg,
    clusterBorder: TOKENS.muted,
    noteBkgColor: TOKENS.code,
    noteTextColor: TOKENS.text,
    noteBorderColor: TOKENS.rule,
  },
};
