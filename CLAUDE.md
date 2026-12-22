# Working rules for Claude sessions in this repo

This repo is Michael Wright's personal website, served by GitHub Pages from the root of `https://wrightm.github.io`. It is a Next.js static export: a homepage that says who Michael is, guides a reader can step through, with figures replayed from traces recorded by real code, and an about page. The articles and their traces are drafted in the learning repo (`wrightm/dsa-and-system-design-patterns`) and copied here. The design is `docs/superpowers/specs/2026-12-19-site-design.md`; the build plan is `docs/superpowers/plans/2026-12-19-site-build.md`.

## Anti-goals

These would make the site a failure even if it works.

- **A figure that shows something the code did not do.** No hand-drawn animation, no hand-edited trace or still. A diagram drawn by hand says it was drawn by hand.
- **Anything of a real sportsbook operator.** The sportsbook project uses an invented operator. No real operator's names, data, systems, markets or odds appear anywhere, and the site says the operator is invented wherever the project appears.
- **Loud or busy pages.** Nothing moves until the reader presses something.
- **Publishing without Michael.** Merging to `main` deploys the live site, so nothing merges until he asks. Nothing is posted outside GitHub without his approval of the exact text.
- **Lower test gates** than the learning repo's site.

## Writing

- Plain language and British spelling, in pages, articles, code comments, test names and commit messages. Pages are `lang="en-GB"`.
- Standard Markdown, Mermaid for diagrams, no GitHub-only alert syntax. Articles stay `.md`, where `<` and `{` in prose are text.
- Architecture diagrams follow the standard in the learning repo: `.claude/skills/architecture-diagrams/SKILL.md` there, checked by its `scripts/check-diagrams.py`. Diagrams are checked in the learning repo, where articles are drafted; this repo does not run that check. The kit's six example diagrams, `fixtures/diagrams/*.mmd`, are of an invented sportsbook; `lib/kit-diagrams.test.ts` checks the parts of the standard a few lines can (title level and type, nine boxes at most, every arrow labelled, external boxes dashed).

## Figures

A figure is React and SVG by default. A library may work out positions; it may not run the algorithm or bring its own look. No figure library is added without following the figures skill.

`figure-libraries.test.ts` enforces this: it fails when `package.json` gains a figure or diagram library that is not on the allowed list in `lib/figure-libraries.ts`, and names the list. React Flow and Cytoscape are refused, with their reasons. Adding to the allowed list is a deliberate edit, to that file and to the test, that Michael sees in review.

Every figure has a still, `content/guides/<guide>/animations/<name>.svg` (or under `fixtures/content/guides/`), which a reader without JavaScript sees and a link preview may show. The still is drawn from the trace's last step by `pnpm stills`, never by hand, and committed beside the trace. `stills-fresh.test.ts` fails on a stale or missing still, and says to run `pnpm stills`. `app/figures/[...id]/route.ts` copies each committed still to `out/figures/<id>.svg`; it fails the build for a figure with no still, because a static export would otherwise write a "Not found" body as the file. `provenance.json` records only the copied traces and sources, not the stills, which are drawn here.

## Content

- `content/guides/<path>/index.md` is a guide, with front matter checked by `lib/content/frontmatter.ts`: `title`, `summary`, `date` (YYYY-MM-DD), `tags`, and for a part of a series `series` and `part` together. Any other key fails. A folder with no `index.md` is not a guide; the hash map's holds only figures and sources until its article arrives.
- `content/series.yaml` declares the series (the Lucene summary there is a placeholder until Michael writes his own) and `content/popular.yaml` lists the guides to put first. `loadLibrary()` fails, naming the file, on any contradiction: a part of an undeclared series, two parts with one number, a part outside its series folder, a standalone guide named for a series, a popular entry that is no guide.
- `content/home.yaml` holds the homepage's headline and lead, and `content/about.md` the about page; both are placeholder wording for Michael to replace, and `loadHome()` fails, naming the file, on a missing or unknown key. The homepage shows the hero, the latest guide with its first figure, the guides in `popular.yaml` and the series; a section with nothing to show is left out, so until a guide is published only the hero and the series appear. The fixtures are never published: `/kit/` shows the homepage built from them, a level down, in its Homepage section.
- `/feed.xml` (Atom), `/sitemap.xml` and `/robots.txt` are route files over `lib/feed.ts` and `lib/crawlers.ts`; the feed's date, with no guide to date it, is `FEED_STARTED`, a fixed day, so a build does not change it. Every page but the kit and the not-found page names its own absolute address as canonical (`lib/metadata.ts`), and a guide's page carries JSON-LD (`lib/structured-data.ts`). The share image's pieces are in `lib/og.tsx`; its route, `app/og/[...slug]/route.tsx`, comes with the first guide, since a static export fails on a route with no page to build.
- `fixtures/content/` has the same shape and is what the tests and the kit page read. Nothing there is ever published as a page, so the kit's series card, series navigation and part page link only within the kit (`SeriesCard` takes an `href`, `SeriesNav` and `ArticleView` an `hrefOf`; the real routes are the default). Its one figure, `example/first-part/put`, is a byte-for-byte copy of the hash map's, with its own `provenance.json`; its still is drawn by `pnpm stills` like any other and is exported at `/figures/example/first-part/put.svg`. A figure id may not exist under both `content/` and `fixtures/content/`.
- `renderMarkdown()` in `lib/markdown/render.tsx` turns a body into React. It reads Markdown, not MDX, and passes inline HTML through with rehype-raw. An image of `animations/<name>.svg` becomes a `Figure` (it must stand in a paragraph of its own, have alt text and have a committed trace under the root its guide came from), a ` ```mermaid ` block becomes `Mermaid`, and the first `# ` heading is dropped. A relative link resolves against the `github` base it is given, and fails without one. Each error starts with the guide's path. For a body shown inside another page, `figurePrefix` goes before each figure's name (its id and step addresses) and `headingOffset` moves every heading down that many levels; the kit uses both, so its fixture part's figure is `part-put` beside the hash map's `put` and its own h1 stays the only one. `ArticleView` with `heading="h2"` does both and marks its `article` with `data-nested`, which the CSS selects on to size the moved headings; it carries no hand-written class.
- The guide pages are `/guides/` (`components/GuidesIndex.tsx`: the series as cards, then the standalone guides, newest first) and `app/guides/[...slug]/page.tsx`, one page for each series and each guide, from `routes()` in `lib/content/routes.ts`; `components/RouteView.tsx` shows a series (`SeriesView`) or a guide (`ArticleView`). Both pages call `loadLibrary()` on the real `content/` at build time, so contradictory content fails `next build`, and `staticParams()` fails with a clear message if there is no page to build, since a static export cannot build a dynamic route with none.
- `components/Mermaid.tsx` draws in the browser only and imports Mermaid when a diagram is drawn, so a page with none never loads it; on the server, without JavaScript and on failure the chart's source shows in a `pre`. The theme is `lib/mermaid-theme.ts`; the five box kinds are styled in `app/global.css` with `!important`, since Mermaid's style sheet inside each SVG is scoped by id and beats a class.
- `pnpm spell` checks `content/**/*.{md,yaml}` against British English (`cspell.json`), skipping code. `cspell.words.txt` holds names and terms of art only, never a word added to quieten a misspelling. cspell is at 9.8.0 because 10.x needs Node 22.18 or later and the site supports 22.13.

## Testing the site

The site's tests are a gate, not a report. These hold for every change, however small.

- Write the test first. Watch it fail for the reason you expect, then make it pass.
- Unit coverage stays at 100% for statements, branches, functions and lines. `vitest.config.ts` measures every source file its globs name, whether or not a test imports it, and `test-gates.test.ts` fails on any source file that the coverage globs or Stryker's `mutate` globs miss without a recorded reason, so a new untested file fails. Reach it with tests of real behaviour: move logic out of framework wiring into a function you can test, and keep the wiring thin.
- The mutation score stays at the threshold in `stryker.config.mjs`, which is 100. A surviving mutant is behaviour nothing checks: kill it with a stronger test, not by loosening the threshold. `pnpm mutation` is incremental and is for iteration only: it can reuse a stale result and be wrong in either direction. `pnpm verify` and CI run every mutant, and theirs are the results that count. Stryker's "static mutants" warning (`warnings.slow`) is switched off in `stryker.config.mjs` because it only says those mutants are slow to run, and they are run on purpose; `ignoreStatic` stays off, and `test-gates.test.ts` fails if either setting changes.
- Every built page has a smoke test. `e2e/pages.spec.ts` finds them in `out/` and checks that they are exactly its `EXPECTED` list, so a new page is added to that list when it is built, and each page is swept for broken links, missing images, console errors and WCAG 2.1 A and AA violations. The same file checks every page at 360 × 740 (no sideways scroll, every figure's drawing and controls inside its frame, a wide `pre` scrolling inside itself) and its weight, in `chromium` only (tagged `@chromium-only`, which the other two projects leave out): the bytes it transfers as it loads, before any press, against `BUDGET_KB` there, a default and a figure for the kit. The budget is Michael's to set; a page over it fails, naming its three largest responses. `pnpm serve` does not compress, so each response's bytes are the built file's own size. The count stops at network idle, which can come early, so the test first checks that every address the page asked for (its scripts, style sheets, preloads and prefetches, and every resource the browser fetched) has a finished response, and fails if one is missing (`lib/page-weight.ts`). Playwright runs every test but the `@chromium-only` ones in three browsers: `chromium` (desktop), `webkit` (desktop Safari) and `phone` (an iPhone 15). Every new interactive feature also gets a targeted Playwright test of its own in `e2e/smoke.spec.ts`.
- Exclusions and disables are the exception, and each one carries its reason where it is made: a coverage exclusion in `vitest.config.ts` only for a file that cannot run under Vitest and that the build or Playwright exercises; `/* v8 ignore */` only for a branch that cannot be reached; `// Stryker disable next-line <mutator>: <reason>` only for a mutant that is equivalent. Never add one without telling Michael, naming the file and the reason.
- Test output stays clean: no warnings, no stray logging, no React `act` notices.
- A change is not done until `pnpm verify` passes. It runs, in order, stopping at the first failure: `pnpm spell`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`, `pnpm exec playwright test` and `pnpm mutation:full` (every mutant). CI runs the same steps in its `site build` and `mutation` jobs (`pnpm spell` is the first step of `site build`), and `workflows.test.ts` fails if they drift apart. Report the real numbers from that run (tests passed, coverage, mutants killed out of the total, smoke tests passed and pages covered), never a summary from memory.

## The backlog

`docs/backlog.md` keeps everything the design and build leave out. `backlog.test.ts` checks its shape.

- Each entry says what the item is, why it was deferred, what would trigger it, and which project owns it.
- An item is removed only when it is built or when Michael drops it. A dropped item moves to a "Decided against" list with the reason, so it is not proposed again.
- Anything deferred during the build is added in the same pull request that defers it.
- When a later project is designed (the pipeline, the Lucene guide, LinkedIn), its design starts by reading its entries here.

## Pull requests and `main`

- Merging into `main` deploys the live site, and the `smoke-live` job then tests it. Nothing merges into `main`, and nothing deploys, unless Michael asks for that step.
- Work on a branch and open a pull request. CI's `site build` and `mutation` jobs run on every pull request; `deploy` and `smoke-live` run only on `main`.
- Actions in `.github/workflows/` are pinned to commit hashes with the version in a comment (`workflows.test.ts` checks this). Dependabot (`.github/dependabot.yml`) keeps them and the packages current.
- Dependency versions in `package.json` are exact, and `pnpm-lock.yaml` is committed. Node 22.13 or later; the pnpm version is `packageManager` in `package.json`.
