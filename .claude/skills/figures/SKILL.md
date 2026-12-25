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
- **Where a new kind's kit trace goes:** a fixture guide folder of its own, `fixtures/content/guides/<guide>/`, holding `animations/`, any `sources/` the steps point at, and its own `provenance.json`. Not `example/first-part` or `hash-table` (the kit's copies of the hash map's traces, which the hash table's kit figures read): one `provenance.json` names one `commit`, and those name the commit the hash map's traces were copied from. A trace of the new kind comes from another commit, so it needs another folder.
- **When no recorder exists:** do steps 1 to 5 below with traces written inside the tests (as `lib/trace/validate.test.ts` does), with every gate green, and commit them. Then stop before step 6 and report: the kind, the state each step must record (the type from step 1), and that steps 6 to 8 and the checklist's still, kit and keyboard items are open. Do not tick those items. Never write a `.trace.json` by hand, not even a fixture, and never edit a still.

## Add a new drawing to the frame

Each step is test first: its new tests fail, for the reason you expect, before its code. A type test (`expectTypeOf`) does nothing at run time, so `pnpm test` passes it either way: its red run is `pnpm typecheck`. `pnpm test` is green between steps, except from step 6 to step 7: the lists that pin every figure name the new one before its still is drawn. `pnpm typecheck` is red from step 1 until step 5. While step 1's test is written and its type is not, nothing but that test names the new type, so its errors are the ones to expect. Once the type exists there is one error only, until step 5: `lib/figures/registry.ts` has no entry for the new kind. Any other type error is a mistake to fix at once.

1. **The type.** Add a `<Kind>Trace`, with its own `kind` and step state, to the `Trace` union in `lib/trace/types.ts`. Code that draws hash tables only is ready: it takes `HashTableTrace`, and where it is handed a `Trace` it calls `ofKind(trace, "hash-table", file)` from `lib/trace/validate.ts`, which refuses any other kind naming the file. `scripts/render-video.ts` does this, because the video draws hash tables only (a video of another kind is in `docs/backlog.md`). The page (`components/Figure.tsx`) and the still (`lib/render/stills.tsx`) find their entry through `figureOf` in `lib/figures/registry.ts`, so neither changes. One test pins the union on purpose: in `lib/trace/validate.test.ts`, "types a hash-table trace as the one member of the Trace union". Change it to pin each member with `TraceOf`.
2. **The checks.** `validateTrace` checks, in this order: `version`, then the kind (it refuses any but `"hash-table"`), then `layout`, then that `steps` is a list of at least one, then `id` and `title` as it builds the object it returns, and last each step. Each case in `lib/trace/validate.test.ts` breaks one field, so no test pins this order; keep it in the hash table's branch and use it in the new kind's, so a trace with two faults reports the same one first in either kind. Make the kind line a branch on the kind, one checker per kind for its own fields and step state: the hash table's `layout` check and `state` move into its branch, and `step` takes the state checker as an argument. `layout` belongs to the hash table: it picks chains or grid. A new kind has a `layout` field only if its recorder writes one (look in the recorded trace); if it does, type it as the values the recorder writes, such as `"single"`, and refuse any other, as the hash table's branch does. If it does not, the type has no such field. Every field the drawing reads is checked. Each refusal gets a case in `lib/trace/validate.test.ts`, and a valid trace of the new kind is returned whole (`toEqual`). Check each field with the checker in `validate.ts` that matches it: `str` for a string, `int` for an integer, `obj` for an object, and `state`, `source` and `step` for their parts. Write a new checker only for a type none of them covers, and then the one check it needs: `Number.isFinite(x)` already refuses a non-number, so a `typeof` before it is a guard no test can tell apart from `false`, and its mutant survives.
3. **The drawing.** A React component under `lib/render/<kind>/` that takes a palette, as `HashTableSvg` takes `Palette`, in its own file with its test. Write the kind its own palette type in `lib/render/<kind>/palette.ts`: the hash table's `Palette` has fields for buckets, nodes and the pipeline that another drawing does not use.
   - Colours come from `lib/tokens.ts` only (`lib/render/stills.test.tsx` checks the still). The palette's test measures every pair with `contrast`: text at 4.5:1 against what it sits on (WCAG 1.4.3, as `lib/tokens.test.ts` holds its text pairs), and a mark that carries meaning, such as a box edge, a link or a focus ring, at 3:1 (WCAG 1.4.11, as `lib/render/hash-table/palette.test.ts` holds its edges).
   - The root `<svg>` has a `viewBox` (`renderStill` throws "the drawing has no viewBox" without one), `role="img"` and an `aria-label`.
   - Size, as `HashTableSvg` does it: the `viewBox` is the scene plus a padding on each side, `width="100%"`, and `style={{ maxWidth: width, height: "auto", display: "block", margin: "0 auto" }}`, so the drawing shrinks to fit a narrow frame, never grows past its own size, and sits centred. Assert that `style` whole with `toBe` on the serialised attribute.
   - One size for every step: lay out every step's state together before drawing any, so the box does not jump as the reader steps. `layoutTrace` in `lib/render/hash-table/layout.ts` works out one frame from all the states (`frameOf`: the longest chain and the longest key), lays each state out in it, then gives every scene the largest width and height. The player gets those scenes from `prepare`, and `drawing(trace, step)` lays out the whole trace and draws one step of it.
   - `animate` is for the tween between steps on the page: an item that moves glides, and one that appears or goes fades. The still, the video's frames and reduced motion draw with `animate` false and get plain attributes. A drawing in which nothing moves, appears or goes needs no Motion and no `animate` prop: the cut to the next step is the change.
   - Draw with SVG attributes (`x`, `width`, `transform`, `opacity`, `fill`), not a `style` object, and state goes in data attributes, never in `className`: Stryker's `class-names` ignorer in `stryker.config.mjs` makes no mutants of class strings, so nothing would check it.
4. **The player.** A `"use client"` component in `components/`, built on `FigureFrame` in `components/FigureFrame.tsx` as `components/HashTablePlayer.tsx` is. It takes `{ meta: FigureMeta; data }`, and draws with `animate={!reducedMotion}` if the drawing has Motion. `FigureFrame` calls its `renderStep(step, previous, reducedMotion)`; a drawing without Motion ignores the last two, as `HashTablePlayer` ignores `_previous`. `FigureFrame` already gives Back and Next, the arrow keys, the step address and the live caption. Write `components/<Kind>Player.test.tsx` first and run it: it fails because the player's module does not exist. Commit that red run, then write the player.
5. **The registry.** An entry in `FIGURES` in `lib/figures/registry.ts`: `prepare` turns the trace into the player's data (plain values, since it crosses from server to client), `Player` is the player, and `drawing(trace, step)` returns the drawing as the still needs it (with `animate: false` if it has Motion). First the tests, in `lib/figures/registry.test.tsx`: add the kind to `Object.keys(FIGURES)`'s list after `"hash-table"` (`toEqual` holds the order the entries are written in), and cases for its `prepare`, `Player` and `drawing`, as the hash table has. Run them: they fail because `FIGURES` has no entry for the kind, alongside step 1's type error. Commit that red run, then write the entry. `pnpm typecheck` is green again. The test "finds a kind other than the hash table" adds a probe kind to `FIGURES` for a moment; its name has a space, so it cannot clash with a real kind. Leave it as it is. Look an entry up with `figureOf(trace)`, never `FIGURES[trace.kind]`: indexed through the union, the entry's methods take `never` once there are two kinds.
6. **The kit.** Copy the recorded trace into a fixture guide folder of its own, as "Where a trace comes from" says, and show it in the "Figure frame" part of `app/kit/page.tsx` with `<Figure id="<folder>/<name>" alt="..." root={FIXTURE_GUIDES} />` (`FIXTURE_GUIDES` from `lib/figures/load.ts`). Without `root`, `Figure` looks under `content/guides` and the kit's tests fail with the trace not found.
   - **The folder and the id:** name the folder after the kind, such as `counter`; the figure's id is the folder then the trace's file name without `.trace.json`, such as `counter/counting`. An id may not exist under both `content/` and `fixtures/content/`, so do not reuse a site guide's folder name.
   - **What it holds:** `animations/<name>.trace.json` and `provenance.json`, which lists every file copied. It needs no `index.md`: a folder without one is not a guide, so the guide loaders skip it. It needs `sources/` only when a step's `source` names a file: `excerptsOf` in `lib/figures/load.ts` reads `sources/<file>` for each and fails if it is missing. Copy those files byte for byte from the same commit and list them in `provenance.json` too. The copy comes here and not earlier: a trace under a guide's `animations/` is a figure to every test that lists figures, and its still needs the drawing and the registry entry, so copying it at step 2 would keep `pnpm test` red from step 2 to step 7. Until now the tests write their traces inline; take their values from a step or two of the recorded trace, so they test the shape the real code writes. Once it is copied, add a case to `lib/trace/validate.test.ts` that the committed trace passes `validateTrace` whole: read it with `fs.readFileSync(tracePath("<folder>/<name>", FIXTURE_GUIDES))`, parse it, and compare `validateTrace`'s result with the parsed JSON using `toEqual`. That file reads a committed trace only in this case; its other cases keep their inline trace, which each breaks in its own way. These lists pin every figure, or the kit's, and each test fails while its list and the copied files disagree, so which are red at a given moment depends on which you change first. `stills-fresh.test.ts` is red until step 7 whatever the order, since the still is not drawn yet. Under `pnpm test`:
   - `COMMITTED_FIGURES` in `test/figures.ts`: add the id under `fixtures`. It is the one list of every figure, read by `stills-fresh.test.ts`, `lib/figures/load.test.ts`, `lib/figures/provenance.test.ts`, `lib/figures/still-route.test.ts`, `app/figures/[...id]/route.test.ts`, and under Playwright by the exported-stills test in `e2e/pages.spec.ts`.
   - `app/kit/page.test.tsx`, which pins the kit's figures: it passes once the kit page shows the figure.

   Under Playwright, which `pnpm test` does not run, so these are checked at step 8 and in `pnpm verify`:
   - In `e2e/pages.spec.ts`, the second list: "each still on the kit is matched to its figure by the name its captions carry" pins the kit's stills in page order with their names, so it is a list of its own.
   - In `e2e/smoke.spec.ts`, the Tab walk ("Tab reaches each figure's controls in order") and the count of players without JavaScript (`toHaveCount` on `[data-figure-player]`) and the comment above it, which names each player.

   A heavier kit may pass its entry in `BUDGET_KB`: say what you measured rather than raising it unasked.
7. **The still.** Run `pnpm stills` and commit the still beside its trace. `stills-fresh.test.ts` fails on a stale or missing one. `pnpm test` is green again.
8. **The Playwright test.** A test of its own in `e2e/smoke.spec.ts`, as the hash table figures have: Next changes the drawing, reduced motion draws without a tween, the keys work, and without JavaScript the still and captions show. The sweep in `e2e/pages.spec.ts` covers only what every figure shares. Playwright tests the built site: its web server is `pnpm serve` over `out/`, so run `pnpm build` first and again after every change. Put the new tests in a `test.describe` with a name of their own, such as `"the counter figure"`, straight after `"the hash table figures"`. Run only them with `pnpm e2e -g "the counter figure" --project=chromium` while writing them, then without `--project` for all three browsers. Nothing else may be on port 4183: the server never reuses one already there. If a test passes in Chromium but times out in `webkit` or `phone`, run an existing test the same way as a control: `pnpm e2e -g "Next on put changes the drawing and the caption" --project=webkit`. If the control fails too, the new test is not the fault: say so in your notes, and let the full `pnpm verify` decide. If the control passes, the new test is wrong.
9. **The guides.** Read `CLAUDE.md`, `CONTRIBUTING.md` and `README.md` against the change. The sentences a new kind makes untrue are those that say what is drawn: the overview here and the guides' lines on `pnpm video`, which draws hash tables only, and anything that counts or names the kit's figures (`CLAUDE.md`'s fixtures paragraph points at `COMMITTED_FIGURES` instead of counting). No test reads these sentences, so reading them is the check. `docs.test.ts`, in `pnpm test`, checks every path a guide puts in backticks: a span with a file extension, or with a slash that starts at a top-level folder, must exist written from the repo root. So write `fixtures/content/guides/<guide>/animations/` (a `<placeholder>` checks only the folder before it), or a figure id such as `example/first-part/put`, which has no extension; never a path from inside a guide's folder such as `animations/<name>.trace.json` with the name filled in.

While working, run `pnpm test`, `pnpm typecheck` and `pnpm spell`. Before pushing, run `pnpm verify`, which runs, in order: `pnpm spell`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`, `pnpm exec playwright test` and `pnpm mutation:full`. New files under `lib/` or `components/` are inside the coverage and mutation globs. A new top-level folder must be added to both `vitest.config.ts` and `stryker.config.mjs`, or `test-gates.test.ts` fails. Tests do no work at module load or in a `describe` body: a mutant that breaks collection counts as a runtime error, not a kill.

## Reaching 100 before the long run

`pnpm verify` takes a long time, and its mutation run is the result that counts. Get there first with the fast tools:

- `pnpm test:coverage` after each step: every new line and branch covered.
- `pnpm mutation --mutate "lib/render/<kind>/**,components/<Kind>Player.tsx,lib/trace/validate.ts,lib/figures/registry.ts,!**/*.test.ts,!**/*.test.tsx"` after steps 2 to 5, with the kind's own names filled in. Write it exactly so:
  - `--mutate` replaces the `mutate` list in `stryker.config.mjs`, excludes and all, so the two `!**/*.test.*` patterns must be in it, after the files they cut from, or the tests themselves are mutated.
  - Stryker splits the value on every comma, so a brace pattern such as `*.test.{ts,tsx}` breaks in two and excludes nothing. Name each extension separately.
  - Give one `--mutate`: a second one replaces the first.

  It is incremental and only for iteration: it may reuse a stale result, either way, and it keeps the results of every file it has ever mutated in `reports/stryker-incremental.json`. Two ways a result can be stale, and the fix for each, neither needing a delete:
  - A file inside `--mutate` shows a result from before your last edit: add `--force`, which tests every mutant in scope again.
  - The report lists a file outside `--mutate`, such as a test file an earlier run mutated by mistake, with its old survivors: `--force` does not clear it, since Stryker carries every old mutant outside the scope into the report, `--force` or not. Give a fresh file instead, `--incrementalFile reports/<new-name>.json`, which starts with no old results; `reports/` is ignored by git.

  `pnpm mutation:full`, which `pnpm verify` runs, reads no incremental file (`stryker.full.config.mjs`), so it is never changed by these runs. Stryker prints each survivor, and `reports/mutation/index.html` shows them.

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
- [ ] The guides say nothing the new kind made untrue, and `docs.test.ts` passes.

## Common mistakes

| Mistake | What happens | Instead |
|---|---|---|
| Writing a trace by hand for the kit | `provenance.json` cannot name a commit that recorded it, and the figure shows what no code did | Record it in the learning repo, or stop and report |
| Letting a library lay out and draw | The figure takes the library's look | The library returns positions; the site's SVG draws |
| A tween in the still | The still has inline Motion styles, which `lib/render/stills.test.tsx` refuses | `drawing` passes `animate: false` |
| Keeping state in `className` | No mutant checks it | Use a data attribute and test it |
| A colour typed into the drawing | The stills test fails, or the contrast is unmeasured | Take it from the palette, built on `lib/tokens.ts` |
