"use client";

import { useMemo } from "react";
import type { FigureMeta } from "../lib/figures/registry";
import { HashTableSvg } from "../lib/render/hash-table/HashTableSvg";
import { type Layout, type LayoutState, type Scene, layoutTrace } from "../lib/render/hash-table/layout";
import { NOTEBOOK } from "../lib/render/hash-table/palette";
import { FigureFrame } from "./FigureFrame";
import { SourceExcerpt } from "./SourceExcerpt";

/** A trace step slimmed on the server to what the browser draws. */
export type HashTableStep = {
  caption: string;
  /** Key into the figure's excerpts, or null when the step names no line of code. */
  excerpt: string | null;
  state: LayoutState;
};

/** What the server sends the browser for a hash table figure. */
export type HashTableData = { layout: Layout; steps: HashTableStep[] };

/** The client half of a hash table figure: lays out every step once and steps through them. */
export function HashTablePlayer({ meta, data }: { meta: FigureMeta; data: HashTableData }) {
  const { steps, layout } = data;
  const scenes = useMemo(() => {
    const laid = layoutTrace(
      steps.map((s) => s.state),
      layout,
    );
    return new Map<HashTableStep, Scene>(steps.map((step, i) => [step, laid[i]!]));
  }, [steps, layout]);
  const hasSource = steps.some((s) => s.excerpt !== null);

  return (
    <FigureFrame
      name={meta.name}
      title={meta.title}
      steps={steps}
      link={meta.link}
      renderStep={(step, _previous, reducedMotion) => (
        <HashTableSvg scene={scenes.get(step)!} palette={NOTEBOOK} animate={!reducedMotion} label={meta.title} />
      )}
      code={
        hasSource
          ? (step) => <SourceExcerpt excerpt={step.excerpt === null ? null : meta.excerpts[step.excerpt]!} />
          : undefined
      }
    />
  );
}
