# Backlog

This is the site's backlog. It lists everything the site design and build plan leave out, why each item waits, what would bring it back, and which project owns it. Read it before designing a later project, and add any item deferred during the build here in the same pull request.

## Rules

- Each entry says what the item is, why it was deferred, what would trigger it, and which project owns it.
- An item is removed only when it is built or when Michael drops it. A dropped item moves to a "Decided against" list with the reason, so it is not proposed again.
- Anything deferred during the build is added in the same pull request that defers it.
- When a later project is designed (the pipeline, the Lucene guide, LinkedIn), its design starts by reading its entries here.

## Deferred

| Item | Why deferred | Trigger | Owner |
|---|---|---|---|
| The pipeline from the learning repo, with a local preview of drafts | Its own design | After this site is built | Pipeline |
| Retire the learning repo's `site/` and redirect its old address | Depends on the pipeline | With the pipeline | Pipeline |
| The hash map article public at two addresses | Needs the redirect | With the pipeline | Pipeline |
| The hash map guide returns | Its text and traces are being reworked in the learning repo, and hidden answers arrive before it. It was taken out before launch, with what only it used: the folder `content/guides/hash-map/` (`index.md`, the `high-bits`, `put` and `resize` traces and stills, `provenance.json`, `sources/ChainedHashMap.java`); the share image route `app/og/[...slug]/route.tsx`, which a static export cannot build with no guide, and its test `app/og/[...slug]/route.test.ts` ("is exported statically", "is built once for each guide of the real content: the hash map's image.png", "answers the hash map's address with its card, a 1200 by 630 PNG, the bytes ogResponse draws", "answers 404 for an address that names no guide"); the budget `/guides/hash-map/: 3765 KB` in `BUDGET_KB` in `e2e/pages.spec.ts`; the e2e block "the hash map guide" in `e2e/smoke.spec.ts` ("has three figures, put, resize and high-bits, with 13, 43 and 32 steps", "draws its Mermaid diagram, with no source left showing", "leaves every table a table, in a named region reached by Tab, names every code block, and breaks no WCAG rule there", "keeps every piece of code inside a table on one line", "does not scroll sideways at 360 wide, with its tables kept whole", "marks its bulleted lists with discs and its numbered lists with numbers, indented, in the body's type", "#resize-17 opens resize at step 17 and leaves put at step 1", "links to the learning repo only at the commit its figures were recorded from", "names its own address as canonical, and its share image is a PNG in out/", "carries its JSON-LD: an Article headlined with its title"); and the tests "the guides page lists the hash map as a standalone guide, and leads to its page" in `e2e/smoke.spec.ts`, "lists the hash map as a standalone guide, linking to its page, with its summary" in `app/guides/page.test.tsx`, "for the hash map is titled by the guide, with its own address and its share image" and "for the hash map shows the guide: its title, its three figures, its diagram, and its links on GitHub at the commit its figures came from" in `app/guides/[...slug]/page.test.tsx`, "shows the hash map as the latest guide, with its put figure and a link to read it" in `app/page.test.tsx`, "has one guide, the hash map, standing alone, with three figures, dated 18 November 2026", "has the hash map's links resolve against its folder in the learning repo at the commit its figures were copied from" and "is the hash map for the committed content, its one guide" in `lib/content/guides.test.ts`, and "returns the validated trace from the site's content" in `lib/figures/load.test.ts`. The tests were removed in commit b55e4cb ("R3 tests: the site has no guide"), and the folder, the route and its test in the commit after it, "R3: take the hash map guide out of the launch build", which `git log --diff-filter=D -- content/guides/hash-map/index.md` names; `git show` or `git revert` of the two restores them all. The entry `content/guides` in `NOT_YET` in `docs.test.ts` goes when the folder returns | Hidden answers have shipped and the reworked guide is re-copied from the learning repo at a new pinned commit, with new traces and a new `provenance.json` | Michael |
| A one-line diagram rule in the site repo, and whether the diagram check runs there | Articles are drafted and checked in the learning repo for now | When articles are first edited in the site repo | Pipeline |
| The Lucene guide plan: parts, order, publishing rate | Its own design | After the pipeline | Lucene guide |
| How an author writes coloured terms and margin notes, and whether a trace carries a term's colour | No article uses them yet | The first Lucene part | Lucene guide |
| Figures of Michael's simplified build beside figures of real Lucene, each labelled | Depends on the guide plan | The guide plan | Lucene guide |
| New drawings: postings list, skip list, segment merge, scoring breakdown | No article needs them yet | Each when its part is written | Lucene guide |
| A shared kit of shapes for drawings | Not worth extracting from one drawing | The second drawing | Lucene guide |
| A source excerpt placed in the prose, quoting a library at a pinned tag | A new feature, not a port | The first part that quotes Lucene source | Lucene guide |
| Announcing the OpenSearch guide | Michael chose to announce Lucene only | When Michael says | Michael |
| LinkedIn posts and videos from each part | Its own design | After the guide plan | LinkedIn |
| A Play button and speed control on the page | The mockup has none; nothing moves unless pressed. The reducer in `lib/player/reducer.ts` already has the play, pause, tick, first, last and speed actions, with their tests, so the work is the controls (Final review M10) | If stepping through a long figure by hand proves tedious (`resize` has 43 steps) | Figures |
| A chooser between recorded scenarios | One scenario per figure is enough for the hash map | The first figure with two runs worth comparing | Figures |
| Full-screen focus mode | Not needed to launch | When a figure is too dense for the column | Figures |
| 3D drawings with Three.js, starting with a throwaway HNSW spike | Only earns its place for vectors and graphs | The vector search part, or Michael asking for the spike | Figures |
| Maths drawings with Mafs | No maths figure yet | The BM25 part | Figures |
| Steppable architecture diagrams replayed from a recorded trace (tier two) | Needs a running system to record | The sportsbook project's first walkthrough | Figures |
| A video of a kind other than the hash table | `remotion/TraceVideo.tsx` lays out hash table scenes and tweens between them itself. The registry's `drawing` gives one finished step with no move between steps, so drawing the video through it needs a new entry in `FigureKind` for a frame part way between two steps, and a redesign of `TraceVideo` | The second kind of trace, when its part wants a video | Figures |
| Typing your own input into a figure | A browser cannot run the Java | Its own design, later | Figures |
| A "verifying a change" skill | The rule and the gates cover it | If agents repeatedly get a hard part wrong, such as killing a surviving mutant | Site |
| A decorative ATLAS collision display on the homepage | Decoration, not recorded from code; needs its own decision | When Michael raises it | Michael |
| Site search | Too few articles to need it | About ten articles | Site |
| Visit counts or analytics | A new moving part | When Michael wants "popular" measured | Site |
| A dark theme | The approved look is light | When Michael asks | Site |
| Syntax colouring in code blocks | The mockup has none; a highlighter is a new dependency | When Michael asks, or the first article where plain code is hard to read | Site |
| Noticing when a copied trace or source file has changed in the learning repo | The site repo cannot see the learning repo; the provenance test only catches edits made here | With the pipeline | Pipeline |
| Figure names made safe in an address fragment (Task 9.6) | Names are lower-case letters, digits and hyphens, checked on load, so none needs escaping today | A name that may hold other characters | Figures |
| A check that no two figures on one page share a name (Task 10.3) | Each guide's names are its files' names, which cannot repeat in one folder | A page that shows figures from more than one guide besides the kit | Figures |
| The provenance messages name only the guide's last folder (Task 10.4) | Every guide with figures is one folder deep today | The first nested guide with figures | Figures |
| The ids given to the figure path helpers are not checked there (Task 10.7) | Every caller passes an id that was validated on load | A caller that builds an id itself | Figures |
| A square focused cell beside the drawing's 2px corners (Task 7.1) | A question of look, for Michael's eye | When Michael looks at the drawing | Michael |
| The focus ring overlaps the next cell by 0.25px (Task 7.3) | Not visible at any zoom tried | A complaint, or the next change to the drawing's spacing | Figures |
| The `.stage` scrolls sideways but is not a tab stop (Task 9.5) | The drawing scales to the stage, and a smoke test pins that nothing scrolls sideways | A drawing that cannot scale, such as a wide graph | Figures |
| The 2px corner only on the internal boxes of a diagram (Task 13.2) | Matches the mockup's boxes; outer frames were not specified | When Michael looks at the diagrams | Michael |
| The diagram label check misses `-)` and `-x` arrows and class relations (Task 13.3) | No diagram in the site uses them | The first diagram that does | Site |
| The wording of the kit diagrams' keys (Task 13.4) | Kit only | The next change to `fixtures/diagrams/` | Site |
| Where the previous and next links sit beside the components (Task 13.5) | Michael's call | When Michael looks at a series part | Michael |
| A lighter Mermaid: ELK loaded only when asked for, or diagrams drawn to SVG at build time (Final review M7) | A page with a diagram is far heavier than the default budget, so it has a budget of its own, which Michael accepted on 2026-12-23 | A page with a diagram nearing its budget, or Michael asking for lighter pages | Site |
| A share image for the homepage and the series pages (Final review M7) | Only guides have one; the others fall back to no image | When a series is first announced | Site |
| The middle colours of the heat scale are defined but unused (Final review M7) | Kept so the scale is whole for the next drawing | The second drawing, or removing them if it does not use them | Figures |
| A homepage kicker in the kit that is placeholder copy (Task 4) | Kit only | When Michael writes the homepage wording | Michael |
| `MarginNote` renders an `aside` inside a `section` (Task 4) | Kit only; a best-practice rule, not a failure | The first article that uses margin notes | Lucene guide |
| The kit's part title level, and nested headings all h3 (Tasks 14.2, 15.1) | Kit only | The next change to how the kit shows a part | Site |
| Three navigation landmarks with one name on the kit (Task 14.4) | Kit only; each guide page has one | The next change to the kit | Site |
| Control characters in a feed entry are not stripped (Task 15.2) | No guide has any; the front matter is written by hand | A title or summary copied from elsewhere | Site |
| `font-size` set twice in `app/global.css` (Task 8.1) | The second wins and is the one tested | The next change to that rule | Site |
| `style` inside a `noscript` in the body (Task 10.6) | Every browser tested applies it | A validator or browser that refuses it | Site |
| `FONT` defined after its first use, and a repeated preamble (Tasks 15.3, 15.5) | Readability only | The next change to that file | Site |
| `min-width: 0` on a flex child that may not need it (Task 16.2) | Harmless, and the narrow-screen test passes with it | The next change to that layout | Site |
| The header's prefetches count towards the page weight (Task 17.4) | Every page is under its budget | A page nearing its budget | Michael |
| Long comment lines in `lib/figures/still-route.ts` and `scripts/render-stills.tsx` (Task 12.4) | Readability only | The next change to those files | Site |
| `isText` and `SLUG` written out in three files (Task 12.2) | Small, and each copy is tested | A fourth copy, or a change to one of them | Site |
| The content loaders' errors do not name the root they read (Task 12.3) | Only `content/` and `fixtures/content/` are read, and each message names the file within | A third root | Site |
| Fixtures are not spell-checked (Task 12.5) | They are invented text for tests, not published | The kit's text being read by others | Site |
| The step-address logic `resolves()` in `e2e/pages.spec.ts` has no test of its own (Task 2) | The smoke tests that open step addresses exercise it | The next change to it | Site |
| A line in `CLAUDE.md` that Mermaid brings cytoscape and d3 in (Task 2) | They arrive only as Mermaid's own dependencies | The lighter-Mermaid item, or a guide that wants them directly | Site |
| The title font test does not prove a loaded Newsreader 500 face (Task 3) | `check()` falls back to the nearest weight; the IBM Plex Sans 500 test shows how to ask for the face | The next change to the fonts | Site |
| `variable()` in `lib/tokens.test.ts` reads the first match only (Task 3) | Each token is declared once today | A token declared twice | Site |
| The accent link check relies on an unknown address giving the not-found page (Task 3) | It does, and another test pins that | A change to the not-found page | Site |
| The CSS parser in `app/prose-styles.test.ts` is brittle (Task 4) | It reads the site's own CSS, whose shape is known | A rule it misreads | Site |
| A tripwire comment in `lib/trace/validate.test.ts` (Task 5) | Wording only | The next change to that test | Site |
| The trace round-trip test expects an unnamed value (Task 6) | Passes for the traces we have | A trace kind with a name field | Figures |
| `sr-only` has no test, and the current line's weight is not asserted (Tasks 8.2, 8.3) | Both are seen to work in the kit | The next change to either rule | Site |
| The figure tests' `hydrated()` polls React's internal props (Task 9.2) | No public signal says a component has hydrated | A React upgrade that renames them | Site |
| A test of the slimmed state that cannot fail (Task 10.1, `components/Figure.test.tsx`) | The behaviour is covered elsewhere | The next change to `Figure` | Figures |
| `cspell` spawned once per test in `spell.test.ts` (Task 12.1) | Slow, not wrong | When the unit run grows slow | Site |
| A test name in `lib/markdown/components.test.tsx` that does not match its `/nowhere` address (Task 13.6) | Wording only | The next change to that test | Site |
| The page-width check reads `innerWidth` and a `pre`'s right edge only (Task 16.1) | Catches every overflow seen so far | An overflow it misses | Site |
| The page-weight check cannot see a fetch still in flight, or an aborted load (Tasks 16.4, 16.5) | The check waits for every address the page asked for | A page whose weight swings between runs | Site |
| The focus-clip check is loose (Task 16.6) | It finds the clipping it was written for | A clipped focus ring it misses | Site |
| Mutants time out: endless loops in `lib/render/hash-table/layout.ts` (lines 181, 223), `lib/render/stills.tsx` (21) and `scripts/check-outside-links.ts` (67, 69), and `lib/figures/load.ts` under load (Task 17.7) | Timeouts count as killed. CI on cc89f77 had 9 and a local run 14, none survived; none is in `name.ts`. `load.ts` had 2 in CI and 7 locally | A timeout that becomes a survivor | Site |
| `void loadFonts()` in `remotion/TraceVideo.tsx` (Task 18.1) | A failed font load is an unhandled rejection that Remotion catches and turns into a cancelled render. Only the dev-only video is affected | A video render that stops on a font error | Site |
| The fonts test in `remotion/` accepts either URL form (Task 18.2) | Both forms load | A Remotion upgrade that changes the form | Site |
| Work done at collection time in `remotion/TraceVideo.test.tsx` (Task 18.4) | It reads fixed files and cannot fail there | The next change to that test | Site |
| Gaps in the outside-link check's link pattern (Task 18A.1) | It finds every link the guides have | A guide with a link it misses | Site |
| A 403 from other hosts, the 20 s limit not asserted, a body not cancelled and no pause per host (Tasks 18A.2, 18A.3, 18A.5) | The weekly check passes, and a failed run emails Michael | A host that blocks or slows the check | Site |
| Comment and wording slips in the outside-link check (Task 18A.6) | Wording only | The next change to it | Site |
| A note in the guides that the weekly link check reports by GitHub's failed-run email (Final review M7) | `.github/workflows/links.yml` says it; the guides do not yet | The first failed weekly run | Site |
| `docs.test.ts` gaps, paths in the learning repo named as prose, and its list of paths elsewhere applying to every guide (Tasks 19.1, 19.2, 19.6) | It checks what a script can; a reader checks the rest | A guide that goes stale without a test failing | Site |
| WebKit click timeouts when the display sleeps are not reproduced in a test (Task 20.1) | The guides say to keep the display awake | If it happens with the display awake | Site |

## Decided against

| Item | Reason | Date |
|---|---|---|
