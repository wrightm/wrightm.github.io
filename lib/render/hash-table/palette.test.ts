import { describe, expect, it } from "vitest";
import { contrast, FONT, TERMS, TOKENS } from "../../tokens";
import { NOTEBOOK } from "./palette";

const HEX = /^#[0-9a-f]{6}$/;

describe("NOTEBOOK", () => {
  // A proposal for Michael to approve: each colour is a notebook token, apart from the middle heat
  // band, which sits between term 6's tint and its text.
  it("draws each colour from the notebook's tokens and terms", () => {
    expect(NOTEBOOK).toMatchObject({
      font: FONT.mono,
      text: TOKENS.text,
      muted: TOKENS.muted,
      bucketFill: TOKENS.code,
      bucketStroke: TOKENS.muted, // muted, not rule: a box edge needs 3:1
      nodeFill: TOKENS.card,
      nodeStroke: TOKENS.text,
      link: TOKENS.muted,
      focus: TOKENS.accent,
      newFill: TERMS[2].tint, // term 3, green
      newStroke: TERMS[2].text,
      pipelineFill: TERMS[1].tint, // term 2, blue
      pipelineStroke: TERMS[1].text,
      heat: [TOKENS.card, TERMS[5].tint, "#78acae", TERMS[5].text, TOKENS.text], // term 6, teal
    });
  });

  // One palette serves the page, the still and the video, so it is plain colours rather than CSS
  // variables, and contrast() can measure every one.
  it("gives every colour as a #rrggbb value, the same on the page as in a still", () => {
    const { font: _, heat, ...colours } = NOTEBOOK;
    for (const colour of [...Object.values(colours), ...heat]) expect(colour).toMatch(HEX);
  });

  it("draws its text in the notebook's monospace font", () => {
    expect(NOTEBOOK.font).toBe(FONT.mono);
  });

  it("every edge that carries meaning has 3:1 against what it sits on", () => {
    for (const [edge, ground] of [
      [NOTEBOOK.bucketStroke, TOKENS.card],
      [NOTEBOOK.nodeStroke, NOTEBOOK.nodeFill],
      [NOTEBOOK.newStroke, NOTEBOOK.newFill],
      [NOTEBOOK.pipelineStroke, NOTEBOOK.pipelineFill],
      [NOTEBOOK.link, TOKENS.card],
    ]) {
      expect(contrast(edge!, ground!), `${edge} on ${ground}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("darkens band by band, from an empty bucket to the longest chains", () => {
    const lighter = NOTEBOOK.heat.map((band) => contrast(band, "#ffffff"));
    expect(lighter).toEqual([...lighter].sort((a, b) => a - b));
    expect(new Set(lighter).size).toBe(NOTEBOOK.heat.length);
  });

  // The accent alone is under 3:1 on the middle bands, so a focused cell carries a 1px ring in
  // the node fill outside its accent stroke (HashTableSvg.test.tsx checks the drawing).
  it("gives the focus colour 3:1 against the ring a focused grid cell is drawn with", () => {
    expect(contrast(NOTEBOOK.focus, NOTEBOOK.nodeFill)).toBeGreaterThanOrEqual(3);
  });
});
