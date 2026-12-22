---
name: figures
description: Use when adding a new kind of trace or drawing to the site's figure player, when a figure needs a package such as D3, Mafs, Three.js or ELK, when package.json gains a chart, diagram or animation library, or when reviewing a change to lib/trace, lib/figures, lib/render or lib/figure-libraries.ts.
---

# Figures

## Overview

A figure only ever shows state that the real code recorded. Its trace comes from the learning repo; this repo validates it, draws one step at a time, and draws the last step as a still. One React and SVG drawing serves the page and the still. The video, `pnpm video`, draws hash tables only for now.

Copying a trace of a kind the site already draws into a guide is not this skill: `CONTRIBUTING.md`, "Add a figure to a guide", covers it.

## Which library, and when

This table is the spec's, word for word (`docs/superpowers/specs/2026-12-19-site-design.md`, "Library reference: which to use when"). `docs.test.ts` fails if the two drift apart.

| Library | Use | Why |
|---|---|---|
| React and SVG, with Motion | Every recorded figure, by default | One component gives the page figure, the still and the video. It stays sharp at any size and a screen reader can read it. |
| D3 | Its maths only: scales, tree and force layouts, curve shapes | It works out where things go; React draws them, so every figure keeps one look. |
| Mafs | Function plots with a point the reader drags, such as a scoring curve | It is React and SVG. A plot of a formula is not a recording of code, so free dragging is honest there. |
| Three.js with React Three Fiber | The few figures that really have a third dimension: vectors, HNSW layers, loss surfaces | Loaded only on pages that use it. It needs a separately rendered still, and captions must carry the explanation. |
| A layered-graph layout such as ELK | Positions for graphs and state machines | Positions only; the site's own parts do the drawing. |
| React Flow | Not used | Made for diagrams the reader edits. It brings its own look and does not lay out nodes. |
| Cytoscape | Not used | It runs graph algorithms itself, and every step here must come from the real code. It draws on canvas, so there is no sharp still. |

The rule behind the table: a library may work out positions, but it may not run the algorithm, and it may not bring its own look.

Only Motion is installed. Every other library in the table is added when the first figure needs it.

## Where a trace comes from

- The learning repo (`wrightm/dsa-and-system-design-patterns`) records it: a probe in the implementation, a scenario test that drives it, and the trace module's `TraceRecorder`, written out with `./gradlew test -Ptraces.update`. Its `CONTRIBUTING.md`, "Adding an animation", has the steps.
- It is copied here unchanged, with its SHA-256 and the 40-character commit in the guide's `provenance.json`. `lib/figures/provenance.ts` checks that for `content/guides` and for `fixtures/content/guides` alike, so a fixture trace is a recorded trace too.
- When no recorder exists for the new kind: build and test steps 1 to 5 below with traces written inside the tests (as `lib/trace/validate.test.ts` does), then stop before step 6 and report that the kind needs a recorder in the learning repo. Never write a `.trace.json` by hand, not even a fixture, and never edit a still.

## Add a new drawing to the frame

1. **The type.** Add a member such as `CounterTrace`, with `kind: "counter"`, to the `Trace` union in `lib/trace/types.ts`. The type checker then demands an entry in `FIGURES` (step 5). The page (`components/Figure.tsx`) and the still (`lib/render/stills.tsx`) find the entry through `figureOf` in `lib/figures/registry.ts`, so neither changes. The video does: `remotion/TraceVideo.tsx` lays out and tweens hash table scenes itself, so `pnpm typecheck` names it. Narrow `TraceVideoProps` to `HashTableTrace`, and make `scripts/render-video.ts` refuse a trace of any other kind with a message naming it, tested with a trace of the new kind. A video of the new kind is in `docs/backlog.md`.
2. **The checks.** `validateTrace` in `lib/trace/validate.ts` refuses every kind but `"hash-table"`. Branch on the kind and check every field the drawing reads, so a bad trace fails the build naming its file. Each refusal gets a case in `lib/trace/validate.test.ts`.
3. **The drawing.** A React component under `lib/render/<kind>/` that takes a palette, as `HashTableSvg` takes `Palette`. Colours come from `lib/tokens.ts` only (`lib/render/stills.test.tsx` checks the still), and each pair is measured at 3:1 or better as `lib/render/hash-table/palette.test.ts` does. The root `<svg>` has a `viewBox` (`renderStill` throws "the drawing has no viewBox" without one), `role="img"` and an `aria-label`. Motion runs only when an `animate` prop is true, so the still and reduced motion get plain attributes. State goes in data attributes, never in `className`: Stryker's `class-names` ignorer in `stryker.config.mjs` makes no mutants of class strings, so nothing would check it.
4. **The player.** A `"use client"` component in `components/`, built on `FigureFrame` in `components/FigureFrame.tsx` as `components/HashTablePlayer.tsx` is. It takes `{ meta: FigureMeta; data }` and draws with `animate={!reducedMotion}`. `FigureFrame` already gives Back and Next, the arrow keys, the step address and the live caption.
5. **The registry.** An entry in `FIGURES` in `lib/figures/registry.ts`: `prepare` turns the trace into the player's data (plain values, since it crosses from server to client), `Player` is the player, and `drawing(trace, step)` returns the drawing with `animate: false` for the still. Add the kind to the list in `lib/figures/registry.test.tsx`. Look an entry up with `figureOf(trace)`, never `FIGURES[trace.kind]`: indexed through the union, the entry's methods take `never` once there are two kinds.
6. **The kit.** Put the recorded trace under `content/guides` or `fixtures/content/guides` with its provenance, and show it in the "Figure frame" part of `app/kit/page.tsx` with `<Figure id="..." alt="..." />`. These pin the kit's figures and fail until updated: `app/kit/page.test.tsx`, `stills-fresh.test.ts`, the stills list in `e2e/pages.spec.ts` and the Tab walk and the count of players without JavaScript in `e2e/smoke.spec.ts`. A heavier kit may pass its entry in `BUDGET_KB`: say what you measured rather than raising it unasked.
7. **The still.** Run `pnpm stills` and commit the still beside its trace. `stills-fresh.test.ts` fails on a stale or missing one.
8. **The Playwright test.** A test of its own in `e2e/smoke.spec.ts`, as the hash table figures have: Next changes the drawing, reduced motion draws without a tween, the keys work, and without JavaScript the still and captions show. The sweep in `e2e/pages.spec.ts` covers only what every figure shares.

While working, run `pnpm test`, `pnpm typecheck` and `pnpm spell`. Before pushing, run `pnpm verify`, which runs, in order: `pnpm spell`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`, `pnpm exec playwright test` and `pnpm mutation:full`. New files under `lib/` or `components/` are inside the coverage and mutation globs. A new top-level folder must be added to both `vitest.config.ts` and `stryker.config.mjs`, or `test-gates.test.ts` fails. Tests do no work at module load or in a `describe` body: a mutant that breaks collection counts as a runtime error, not a kill.

## Add a library

1. Find it in the table. A library that is not there, or a row marked "Not used", is a design change for the owner: stop and ask.
2. Check the current version on the npm registry and its fit: React 19, SVG output where the table expects SVG, and its weight on the page.
3. Install it at an exact version, and commit `pnpm-lock.yaml`.
4. Every package the table names is already on `ALLOWED` in `lib/figure-libraries.ts`. A package that is not, such as a further `d3-*` module, goes on `ALLOWED`, on the pinned list in `figure-libraries.test.ts` and on its row in `PACKAGES_OF_ROW` in `docs.test.ts`, in a change the owner reviews. `figure-libraries.test.ts` fails when `package.json` gains a figure library missing from the list.
5. Load it only on pages that use it: import it dynamically, as `components/Mermaid.tsx` imports Mermaid, with a Playwright test like "leaves Mermaid out of a page with no diagram" in `e2e/smoke.spec.ts`.
6. Three.js draws on WebGL, so `renderStill` cannot draw its still from the drawing. How its still is rendered is not settled: report it rather than inventing a way.

## Checklist

- [ ] Every step shown is recorded state from a trace the real code wrote; nothing is hand-written.
- [ ] Nothing moves until the reader presses Next, Back or an arrow key.
- [ ] With reduced motion, a step cuts to the next drawing with no tween.
- [ ] Every control works from the keyboard, and the Tab walk in `e2e/smoke.spec.ts` lists the figure.
- [ ] The captions alone tell the story, without the drawing.
- [ ] The captions read in order, each adding something to the one before.
- [ ] The guide's text explains what the figure shows; the figure does not stand alone.
- [ ] The still is drawn with `pnpm stills` and committed beside its trace.
- [ ] The kit shows the new drawing, and its pinned lists are updated.
- [ ] Coverage is at 100% and every mutant is killed, with no new exclusion, `v8 ignore` or `Stryker disable` unless the owner was told.
- [ ] Any library comes from the table, at an exact version, loaded only where it is used.

## Common mistakes

| Mistake | What happens | Instead |
|---|---|---|
| Writing a trace by hand for the kit | `provenance.json` cannot name a commit that recorded it, and the figure shows what no code did | Record it in the learning repo, or stop and report |
| Letting a library lay out and draw | The figure takes the library's look | The library returns positions; the site's SVG draws |
| A tween in the still | The still has inline Motion styles, which `lib/render/stills.test.tsx` refuses | `drawing` passes `animate: false` |
| Keeping state in `className` | No mutant checks it | Use a data attribute and test it |
| A colour typed into the drawing | The stills test fails, or the contrast is unmeasured | Take it from the palette, built on `lib/tokens.ts` |
