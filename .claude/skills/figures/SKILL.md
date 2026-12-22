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

- **Look for a recorder** in the learning repo, `wrightm/dsa-and-system-design-patterns`, a separate clone that you only read. From its root, `git grep -n "new TraceRecorder(" -- '*.java'` lists every recorder; the third argument is the kind it writes, as `"hash-table"` in `HashMapScenarios`. `git ls-files '*/animations/*.trace.json'` lists the traces it has committed, each with its `"kind"` near the top. No recorder of the kind means no trace: see the last bullet.
- **How a recorder is written there** is in that repo's `CONTRIBUTING.md`, "Adding an animation": a probe interface in the implementation, a probe in the tests that turns its events into `TraceRecorder` steps, and scenario tests, written out with `./gradlew test -Ptraces.update` into the topic's `animations/` folder. That work is the owner's, in that repo.
- **Copy a recorded trace** as `CONTRIBUTING.md`, "Add a figure to a guide", says: byte for byte into `content/guides/<guide>/animations/` (or `fixtures/content/guides/<guide>/animations/` for the kit), then in that guide's `provenance.json` the `repo` (`wrightm/dsa-and-system-design-patterns`), the 40-character `commit` it was copied from, and under `files` its path from the guide's folder (`animations/<name>.trace.json`) with its SHA-256. `lib/figures/provenance.ts` checks every byte, for fixtures too.
- **When no recorder exists:** do steps 1 to 5 below with traces written inside the tests (as `lib/trace/validate.test.ts` does), with every gate green, and commit them. Then stop before step 6 and report: the kind, the state each step must record (the type from step 1), and that steps 6 to 8 and the checklist's still, kit and keyboard items are open. Do not tick those items. Never write a `.trace.json` by hand, not even a fixture, and never edit a still.

## Add a new drawing to the frame

Each step is test first: its new tests fail, for the reason you expect, before its code. `pnpm test` is green between steps. `pnpm typecheck` is red from step 1 until step 5, with one error only: `lib/figures/registry.ts` has no entry for the new kind. Any other type error is a mistake to fix at once.

1. **The type.** Add a `<Kind>Trace`, with its own `kind` and step state, to the `Trace` union in `lib/trace/types.ts`. Code that draws hash tables only is ready: it takes `HashTableTrace`, and where it is handed a `Trace` it calls `ofKind(trace, "hash-table", file)` from `lib/trace/validate.ts`, which refuses any other kind naming the file. `scripts/render-video.ts` does this, because the video draws hash tables only (a video of another kind is in `docs/backlog.md`). The page (`components/Figure.tsx`) and the still (`lib/render/stills.tsx`) find their entry through `figureOf` in `lib/figures/registry.ts`, so neither changes. One test pins the union on purpose: in `lib/trace/validate.test.ts`, "types a hash-table trace as the one member of the Trace union". Change it to pin each member with `TraceOf`.
2. **The checks.** `validateTrace` checks the fields every trace has (`version`, `id`, `title`, and `steps` as a list of at least one), then refuses any kind but `"hash-table"`. Make that line a branch on the kind, one checker per kind for its own fields and step state: the hash table's `layout` check and `state` move into its branch, and `step` takes the state checker as an argument. Every field the drawing reads is checked. Each refusal gets a case in `lib/trace/validate.test.ts`, and a valid trace of the new kind is returned whole (`toEqual`). Write the one check a field needs: `Number.isFinite(x)` already refuses a non-number, so a `typeof` before it is a guard no test can tell apart from `false`, and its mutant survives.
3. **The drawing.** A React component under `lib/render/<kind>/` that takes a palette, as `HashTableSvg` takes `Palette`, in its own file with its test.
   - Colours come from `lib/tokens.ts` only (`lib/render/stills.test.tsx` checks the still). The palette's test measures every pair with `contrast`: text at 4.5:1 against what it sits on (WCAG 1.4.3, as `lib/tokens.test.ts` holds its text pairs), and a mark that carries meaning, such as a box edge, a link or a focus ring, at 3:1 (WCAG 1.4.11, as `lib/render/hash-table/palette.test.ts` holds its edges).
   - The root `<svg>` has a `viewBox` (`renderStill` throws "the drawing has no viewBox" without one), `role="img"` and an `aria-label`.
   - `animate` is for the tween between steps on the page: an item that moves glides, and one that appears or goes fades. The still, the video's frames and reduced motion draw with `animate` false and get plain attributes. A drawing in which nothing moves, appears or goes needs no Motion and no `animate` prop: the cut to the next step is the change.
   - Draw with SVG attributes (`x`, `width`, `transform`, `opacity`, `fill`), not a `style` object, and state goes in data attributes, never in `className`: Stryker's `class-names` ignorer in `stryker.config.mjs` makes no mutants of class strings, so nothing would check it.
4. **The player.** A `"use client"` component in `components/`, built on `FigureFrame` in `components/FigureFrame.tsx` as `components/HashTablePlayer.tsx` is. It takes `{ meta: FigureMeta; data }`, and draws with `animate={!reducedMotion}` if the drawing has Motion. `FigureFrame` already gives Back and Next, the arrow keys, the step address and the live caption.
5. **The registry.** An entry in `FIGURES` in `lib/figures/registry.ts`: `prepare` turns the trace into the player's data (plain values, since it crosses from server to client), `Player` is the player, and `drawing(trace, step)` returns the drawing as the still needs it (with `animate: false` if it has Motion). `pnpm typecheck` is green again. In `lib/figures/registry.test.tsx`, add the kind to `Object.keys(FIGURES)`'s list after `"hash-table"`: `toEqual` holds the order the entries are written in. Look an entry up with `figureOf(trace)`, never `FIGURES[trace.kind]`: indexed through the union, the entry's methods take `never` once there are two kinds.
6. **The kit.** Put the recorded trace under `content/guides` or `fixtures/content/guides` with its provenance, and show it in the "Figure frame" part of `app/kit/page.tsx` with `<Figure id="..." alt="..." />`. These pin the kit's figures and fail until updated, so `pnpm test` is red from here until step 7: `app/kit/page.test.tsx`, `stills-fresh.test.ts`, the stills list in `e2e/pages.spec.ts` and the Tab walk and the count of players without JavaScript in `e2e/smoke.spec.ts`. A heavier kit may pass its entry in `BUDGET_KB`: say what you measured rather than raising it unasked.
7. **The still.** Run `pnpm stills` and commit the still beside its trace. `stills-fresh.test.ts` fails on a stale or missing one. `pnpm test` is green again.
8. **The Playwright test.** A test of its own in `e2e/smoke.spec.ts`, as the hash table figures have: Next changes the drawing, reduced motion draws without a tween, the keys work, and without JavaScript the still and captions show. The sweep in `e2e/pages.spec.ts` covers only what every figure shares.

While working, run `pnpm test`, `pnpm typecheck` and `pnpm spell`. Before pushing, run `pnpm verify`, which runs, in order: `pnpm spell`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`, `pnpm exec playwright test` and `pnpm mutation:full`. New files under `lib/` or `components/` are inside the coverage and mutation globs. A new top-level folder must be added to both `vitest.config.ts` and `stryker.config.mjs`, or `test-gates.test.ts` fails. Tests do no work at module load or in a `describe` body: a mutant that breaks collection counts as a runtime error, not a kill.

## Reaching 100 before the long run

`pnpm verify` takes a long time, and its mutation run is the result that counts. Get there first with the fast tools:

- `pnpm test:coverage` after each step: every new line and branch covered.
- `pnpm mutation --mutate "lib/render/<kind>/**"` (and the other new files) after steps 2 to 5. It is incremental and only for iteration: it may reuse a stale result, either way. It prints each survivor, and `reports/mutation/index.html` shows them.

The survivors a drawing and a player leave, and how the hash table's tests kill them:

| Survivor | Killed by |
|---|---|
| `{}` or `""` in a `style` object | Draw with SVG attributes instead. Where a `style` is needed, assert the whole serialised attribute with `toBe`, as `HashTableSvg.test.tsx` does for the root `<svg>`; one property checked leaves the rest alive |
| `{}` for a Motion `initial`, `animate`, `exit` or `transition` | Mock `motion/react` with elements that write their props into a data attribute, and assert every object with `toEqual`, as `lib/render/hash-table/HashTableSvg.motion.test.tsx` does; also assert that with `animate` false nothing goes through Motion |
| `+` turned to `-`, or a constant changed, in a layout sum | Pin each result to its exact number with `toBe`, in a case where every term is non-zero, as `HashTableSvg.test.tsx` pins the `viewBox` of a 100 by 50 scene to `"-8 -8 116 66"`; `toBeGreaterThan` lets most of them live |
| `false` for a guard | A redundant guard behaves the same either way: delete it and keep the one check needed |
| A caption, label or attribute changed to `""` | Assert the exact text or attribute, not that one exists |
| A list or order changed | `toEqual` with the whole list, in order |

A survivor is a test to write, never a disable or a lower threshold. If one cannot be killed, say which and why to the owner.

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
- [ ] Coverage is at 100% and every mutant is killed in a full `pnpm verify` run, reached first as "Reaching 100 before the long run" says, with no new exclusion, `v8 ignore` or `Stryker disable` unless the owner was told.
- [ ] Any library comes from the table, at an exact version, loaded only where it is used.

## Common mistakes

| Mistake | What happens | Instead |
|---|---|---|
| Writing a trace by hand for the kit | `provenance.json` cannot name a commit that recorded it, and the figure shows what no code did | Record it in the learning repo, or stop and report |
| Letting a library lay out and draw | The figure takes the library's look | The library returns positions; the site's SVG draws |
| A tween in the still | The still has inline Motion styles, which `lib/render/stills.test.tsx` refuses | `drawing` passes `animate: false` |
| Keeping state in `className` | No mutant checks it | Use a data attribute and test it |
| A colour typed into the drawing | The stills test fails, or the contrast is unmeasured | Take it from the palette, built on `lib/tokens.ts` |
