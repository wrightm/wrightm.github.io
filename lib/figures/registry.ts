import type { ComponentType, ReactElement } from "react";
import { createElement } from "react";
import { type HashTableData, HashTablePlayer } from "../../components/HashTablePlayer";
import type { Excerpt } from "../../components/SourceExcerpt";
import { HashTableSvg } from "../render/hash-table/HashTableSvg";
import { layoutTrace, slimState } from "../render/hash-table/layout";
import { NOTEBOOK } from "../render/hash-table/palette";
import type { HashTableTrace, Trace } from "../trace/types";

/** What every player is told about its figure, whatever its kind. */
export type FigureMeta = {
  /** The figure's id on the page and its address prefix: "put" for "hash-map/put". */
  name: string;
  title: string;
  /** The excerpt for every `<file>:<line>` a step names. */
  excerpts: Record<string, Excerpt>;
  link?: { href: string; text: string };
};

/** Anything with a kind: a trace, or in a test a stand-in for one. */
type Kinded = { kind: string };

/** How one kind of trace becomes a figure: its data for the browser, its player and its still. */
export type FigureKind<T extends Kinded> = {
  /** Runs on the server: what the client needs, slimmed. */
  prepare(trace: T): unknown;
  /** A client component, given what `prepare` returned as `data`. */
  Player: ComponentType<{ meta: FigureMeta; data: never }>;
  /** One step, drawn in place, for the still. */
  drawing(trace: T, step: number): ReactElement;
};

function prepareHashTable(trace: HashTableTrace): HashTableData {
  return {
    layout: trace.layout,
    steps: trace.steps.map((step) => ({
      caption: step.caption,
      excerpt: step.source === null ? null : `${step.source.file}:${step.source.line}`,
      state: slimState(step.state, trace.layout),
    })),
  };
}

/** For each kind in a union of traces, how that kind is shown. */
export type Registry<T extends Kinded> = { [K in T["kind"]]: FigureKind<Extract<T, { kind: K }>> };

/**
 * Every kind of trace and how it is shown. A kind with no entry fails the type check rather than
 * drawing nothing, and `validateTrace` rejects any kind not in `Trace["kind"]`.
 */
export const FIGURES: Registry<Trace> = {
  "hash-table": {
    prepare: prepareHashTable,
    Player: HashTablePlayer,
    drawing(trace, step) {
      // Laid out in the frame of the whole trace, so a still is the size of the player's drawing.
      const scenes = layoutTrace(
        trace.steps.map((s) => slimState(s.state, trace.layout)),
        trace.layout,
      );
      return createElement(HashTableSvg, { scene: scenes[step]!, palette: NOTEBOOK, animate: false, label: trace.title });
    },
  },
};

/**
 * The entry for a trace's kind, whichever member of the union the trace is. Indexing the registry
 * with `trace.kind` directly types the entry as the intersection of every kind's, which is `never`
 * once the union has two members; looking it up through `K` keeps the entry and the trace paired.
 */
export function entryFor<T extends Kinded, K extends T["kind"] = T["kind"]>(
  figures: Registry<T>,
  trace: Extract<T, { kind: K }>,
): FigureKind<Extract<T, { kind: K }>> {
  return figures[trace.kind as K];
}

/** How a trace of any kind is shown. */
export function figureOf(trace: Trace): FigureKind<Trace> {
  return entryFor<Trace>(FIGURES, trace);
}
