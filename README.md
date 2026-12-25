# Michael Wright's site

## What it is

This is the source of a personal website: a homepage that says who Michael Wright is, guides a reader can step through, and an about page. A guide is an article with figures. Each figure replays a trace recorded from real code, one step at a time, with a caption for each step.

It is a Next.js static export: the build writes plain files to `out/`, and a static server can serve them. Pages need no server and nothing moves until the reader presses something.

This branch is not the live site. `main` still holds the earlier site until the owner replaces it, and nothing here has been deployed from this branch.

## Run it

You need Node 22.13 or later and pnpm 10 (the exact version is `packageManager` in `package.json`).

```sh
pnpm install
pnpm build
pnpm serve
```

`pnpm build` writes the site to `out/`. `pnpm serve` serves `out/` from the root, as GitHub Pages does, on port 4183. There is no development server: change something, build, and serve.

The other scripts are in `package.json`. The ones you will use most:

- `pnpm test` runs the unit tests once, and `pnpm test:coverage` runs them with the coverage gate.
- `pnpm typecheck` checks the types and `pnpm spell` checks the spelling of the content, the guides and the skills.
- `pnpm stills` redraws the still image of every figure.
- `pnpm video <figure id> <output.mp4>` renders a hash table figure as a short video.
- `pnpm links:outside` checks the links that go to other sites, once the site is built.
- `pnpm verify` runs every gate in turn, as the next sections describe.

## The pages

| Address | What it is |
|---|---|
| `/` | The homepage: the headline, the latest guide with its first figure, the popular guides and the series. |
| `/guides/` | Every series, then the guides that stand alone, newest first. |
| `/guides/<path>/` | One guide, or one series with its parts: one for each folder of `content/guides/` that has an `index.md`, and one for each series in `content/series.yaml`. |
| `/about/` | The about page. |
| `/kit/` | Every building block of the site, shown once, from invented content. It is for building the site, is kept out of search results and nothing links to it. |
| `/feed.xml`, `/sitemap.xml`, `/robots.txt` | The Atom feed, the sitemap and the crawler rules. |
| `/og/<path>/image.png` | The share image of each guide. Not built while the site has no guide: its route returns with the hash map guide (`docs/backlog.md`). |
| `/figures/<id>.svg` | The still of each figure. |
| `/404/` | The page for an address that is not a page. |

## Where things live

- `content/guides/<path>/index.md` is a guide. A folder with no `index.md` is not a guide. The site has no guide yet, so a clone has no `content/guides` folder: the hash map guide returns after its rework (`docs/backlog.md`). Its `animations/` folder holds each figure's trace (`<name>.trace.json`) and still (`<name>.svg`), its `sources/` folder the code the figures quote, and its `provenance.json` records the learning repo's commit they were copied from.
- `content/series.yaml` declares the series, `content/popular.yaml` lists the guides to show first, `content/home.yaml` holds the homepage's words and `content/about.md` is the about page.
- `fixtures/content/` has the same shape and feeds the tests and the kit page. It is never published as a page. The kit's hash table figures come from `fixtures/content/guides/hash-table/`, copies of recorded traces in a folder with no `index.md`, so the kit needs no real guide.
- `app/` holds the pages and routes, `components/` the React components, `lib/` the code behind them (loading content, rendering Markdown, laying out and drawing figures) and `remotion/` the video.
- `scripts/` holds the commands that `pnpm` runs, and `e2e/` the Playwright tests of the built pages.
- `docs/superpowers/specs/2026-12-19-site-design.md` is the design, `docs/superpowers/plans/2026-12-19-site-build.md` the plan the site was built from and `docs/backlog.md` what the build left out.
- `CONTRIBUTING.md` says how to add a guide or a figure. `CLAUDE.md` holds the rules for an AI agent working here.

## How a figure works

A guide's Markdown names a figure as an image, `animations/<name>.svg`. The build finds `animations/<name>.trace.json` beside it, a list of steps recorded by the real Java code in the learning repo, each with a caption and the state at that step. The figure is a player that draws one step at a time from that trace; the reader moves with Next and Back or the arrow keys, and the address records the step. Without JavaScript, the reader sees the still, which `pnpm stills` draws from the trace's last step, and the captions as a list. Nothing is drawn by hand: a figure that shows something the code did not do would be a failure.

## The gates

A change is not done until `pnpm verify` passes. It runs, in order, stopping at the first failure: `pnpm spell`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`, `pnpm exec playwright test` and `pnpm mutation:full`.

- Unit coverage must be 100% of statements, branches, functions and lines.
- Mutation testing must kill every mutant. Stryker changes the source one small way at a time and each change must fail a test.
- Playwright tests every built page in three browsers (desktop Chrome, desktop Safari and an iPhone 15) for broken links, console errors and accessibility, and checks each page's weight against a budget. The budgets in `e2e/pages.spec.ts` are the owner's: 875 KB for a page by default, and more for the two pages that load Mermaid.
- `pnpm verify` takes some time: the mutation run is the longest part.

Continuous integration (`.github/workflows/site.yml`) runs the same steps on every pull request, in a `site build` job and a `mutation` job. For a push to `main`, or a run started by hand on `main`, it then has a `deploy` job and a `smoke-live` job, which are defined but have not run for this branch. Only `deploy` may write to Pages; every other job can only read the code, and every job has a time limit. `.github/workflows/links.yml` checks the links to other sites every Monday; a schedule runs only on the default branch, so it starts once the site is on `main`.

## Where it stands

The site is built and tested but not released. Nothing merges to `main`, and nothing is posted outside GitHub, until the owner asks.
