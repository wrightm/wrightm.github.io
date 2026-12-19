import { FONT, TERMS, TOKENS } from "../../tokens";

/** Colours and fonts the hash table renderer draws with. */
export type Palette = {
  font: string;
  text: string;
  muted: string;
  bucketFill: string;
  bucketStroke: string;
  nodeFill: string;
  nodeStroke: string;
  link: string;
  /** Stroke of a focused bucket or a node being compared (also dashed, so it does not rely on colour). */
  focus: string;
  /** Fill and stroke of the node holding the key being put (also a thick stroke and bold text). */
  newFill: string;
  newStroke: string;
  pipelineFill: string;
  pipelineStroke: string;
  /** One colour per band of `HEAT_BANDS`, from empty to long chains. */
  heat: readonly [string, string, string, string, string];
};

/**
 * The Lab notebook's colours and monospace font, for the page, the stills and the video alike.
 * A proposal for Michael to approve. Every colour is a notebook token, apart from the middle heat
 * band, which sits between term 6's tint and its text. Edges that carry meaning have 3:1 against
 * what they sit on (palette.test.ts measures each).
 */
export const NOTEBOOK: Palette = {
  font: FONT.mono,
  text: TOKENS.text,
  muted: TOKENS.muted,
  bucketFill: TOKENS.code,
  // Muted, not rule: a box edge needs 3:1.
  bucketStroke: TOKENS.muted,
  nodeFill: TOKENS.card,
  nodeStroke: TOKENS.text,
  link: TOKENS.muted,
  focus: TOKENS.accent,
  // Term 3, green.
  newFill: TERMS[2].tint,
  newStroke: TERMS[2].text,
  // Term 2, blue.
  pipelineFill: TERMS[1].tint,
  pipelineStroke: TERMS[1].text,
  // Term 6, teal.
  heat: [TOKENS.card, TERMS[5].tint, "#78acae", TERMS[5].text, TOKENS.text],
};
