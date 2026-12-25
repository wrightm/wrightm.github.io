# Contributing

This guide is for the owner in six months, and for an agent asked to add a guide or a figure. It says what to do and which test fails if you do it wrongly. `README.md` says what the site is, and `CLAUDE.md` holds the rules an agent works under. Work needs Node 22.13 or later and pnpm 10 (the exact version is `packageManager` in `package.json`), and `pnpm install` first.

Every change starts with a failing test. Write it, watch it fail for the reason you expect, then make it pass.

## Add a guide by hand

Guides are drafted in the learning repo (`wrightm/dsa-and-system-design-patterns`) and copied here by hand. There is no pipeline yet: it is in `docs/backlog.md`.

1. Make the folder `content/guides/<path>/` and copy the article to `content/guides/<path>/index.md` from the learning repo, unchanged except for the front matter. A part of a series lives in `content/guides/<series>/<name>/`.
2. Write the front matter. The keys are `title`, `summary`, `date` (YYYY-MM-DD) and `tags`; a part of a series also has `series` and `part` together; and `source` is the guide's folder on GitHub at one commit, such as `https://github.com/<owner>/<repo>/blob/<40-character commit>/<folder>/`. It is never a branch or a tag. Relative links in the article resolve against it. Any other key fails, and `lib/content/frontmatter.ts` says which.
3. If the guide has figures or quotes code, copy them as the next section says. When the folder has a `provenance.json`, `source` must name the repository and commit it records.
4. A new series is declared in `content/series.yaml`, with a slug, a title and a summary. A guide to show first on the guides page is added to `content/popular.yaml`.
5. Run `pnpm stills`, then `pnpm build`. `loadLibrary()` checks the whole of `content/` and the build fails, naming the file, on any contradiction: a part of an undeclared series, two parts with one number, a popular entry that is not a guide.
6. Every new page is built, a series page (`/guides/<series>/`) included, so add its address to the `EXPECTED` list in `e2e/pages.spec.ts` or the page smoke test fails.
7. A page that carries a Mermaid diagram is far heavier than the default, so it needs its own entry in `BUDGET_KB` in the same file, as the kit has. Any other page has the default. A page over its budget fails, naming its largest responses. The budgets are the owner's, so say in the pull request what you measured rather than raising one unasked.
8. Run `pnpm test` while you work: it runs the unit tests once, including the checks of the content, the provenance and the stills.
9. Run `pnpm spell`. The check is British English over `content/**/*.{md,yaml}`, the three guides and `.claude/skills/**/*.md`, and skips code. Add a word to `cspell.words.txt` only if it is a name or a term of art, never to quieten a misspelling.

Articles stay Markdown, with Mermaid for diagrams and no GitHub-only alert syntax. A diagram drawn by hand says that it was.

### Hidden answers

A question whose answer stays hidden until the reader asks is a plain `<details>` block, as the learning repo's article template writes it: the experiment's question, or each numbered question under "Check your understanding".

```markdown
<details>
<summary>Before you look: the question</summary>

The answer, in Markdown: paragraphs, a table, a code block.

</details>
```

Keep the two blank lines, one after `</summary>` and one before `</details>`: without them the answer is read as raw HTML, not Markdown, so its emphasis, tables and code come out as plain text. The block is plain Markdown on GitHub too, where it opens and closes the same way. The site styles it and nothing more (the `details` rules in `app/global.css`), so it opens by click, Enter or Space with no JavaScript. The kit shows two, one after the other, under "Hidden answer", and its tests are in `lib/markdown/render.test.tsx`, `app/kit/page.test.tsx` and "the hidden answer" in `e2e/smoke.spec.ts`.

Content is trusted. Raw HTML in an article reaches the page as written (rehype-raw, with no sanitiser) and a link may use any scheme, so only the owner's own writing goes in `content/`, never text pasted from someone else.

## Add a figure to a guide

A figure is never drawn by hand. Its trace is recorded by the real code in the learning repo and copied here.

1. Copy the trace to `content/guides/<guide>/animations/<name>.trace.json`, and any Java it quotes to `content/guides/<guide>/sources/`, from the same commit as the rest of the guide's files. The name is lower-case letters, digits and hyphens.
2. Record each copied file's SHA-256 in `content/guides/<guide>/provenance.json`, beside the repository and the 40-character commit (`fixtures/content/guides/hash-table/provenance.json` shows the shape). `lib/figures/provenance.ts` fails the tests when a copied file is not listed, is listed but missing, or has been edited by hand. Copy the file again rather than editing it.
3. In `index.md`, write the figure as an image of `animations/<name>.svg` in a paragraph of its own, with alt text. The build finds the trace beside it. A figure's id is its guide's folders then its name, such as `hash-map/put`.
4. Run `pnpm stills` to draw the still, and commit it beside the trace. `stills-fresh.test.ts` fails on a stale or missing still.

A new kind of trace needs more than a copy: a type in `lib/trace/types.ts`, its checks in `lib/trace/validate.ts`, a drawing and a player, and an entry in `FIGURES` in `lib/figures/registry.ts`, which the type checker demands. The page and the still find the entry through `figureOf`, so they need no change. The figures skill, `.claude/skills/figures/SKILL.md`, has the steps, the tests each one changes, the library table and a checklist. A figure is React and SVG. A library may work out positions; it may not run the algorithm or bring its own look. `lib/figure-libraries.ts` lists the libraries allowed, and `figure-libraries.test.ts` fails when `package.json` gains another. Adding to the list is a deliberate edit that the owner sees in review.

## Redraw the stills

`pnpm stills` draws `<name>.svg` beside every `<name>.trace.json` under `content/guides` and `fixtures/content/guides`, from the trace's last step, and rewrites only the files that changed. Run it whenever a trace or the drawing code changes, and commit the result. A still is what a reader without JavaScript sees and what a link preview may show. The build copies each committed still to `out/figures/<id>.svg`, and fails for a figure with none.

## Make a video

`pnpm video <figure id> <output.mp4>` renders a figure's trace as a short video with the same drawing the site uses, for example `pnpm video hash-map/put put.mp4` once the hash map guide is back. It reads figures from `content/` only, so while the site has no guide it has nothing to render. The end card names the guide's address. It draws hash tables only, and refuses a trace of any other kind, naming it: a video of another kind of trace is in `docs/backlog.md`. The first render downloads Remotion's headless browser. The code is in `remotion/`, and Remotion is used only by this script, never by a page.

A video is never committed, and it is never posted without the owner's approval of the exact text that goes with it.

## The kit

`/kit/` shows every building block of the site once, built from invented content under `fixtures/content/`, so the tests and the page can show a part without a real guide. Its hash table figures are recorded traces all the same: `fixtures/content/guides/hash-table/` holds byte-for-byte copies of the hash map guide's traces and Java, with their `provenance.json`, and has no `index.md`, so it is not a guide. The kit and the tests of shared behaviour read that folder rather than a guide's. It is for building the site: crawlers are kept out and nothing links to it. A new building block is added to `KIT_PARTS` in `lib/kit.ts` and shown on the page in `app/kit/page.tsx`. Its six example diagrams are `fixtures/diagrams/*.mmd`, of an invented sportsbook: no real operator's names, data or systems appear anywhere in the site's guides or examples.

## The backlog

`docs/backlog.md` lists everything the design and the build leave out, and `backlog.test.ts` checks its shape. Each entry says what the item is, why it was deferred, what would trigger it and which project owns it. An item is removed only when it is built or when the owner drops it, and a dropped item moves to "Decided against" with its reason, so it is not proposed again. Anything deferred while building is added in the same pull request that defers it. A later project starts its design by reading its entries.

## How a pull request is checked

Work on a branch and open a pull request. `main` deploys the site when it changes, so nothing merges until the owner asks.

`pnpm verify` runs, in order, stopping at the first failure: `pnpm spell`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`, `pnpm exec playwright test` and `pnpm mutation:full`. Run it before you push. A checkout with an old `.next/` fails `pnpm typecheck` after a route is removed, since Next's generated route types still name it; delete `.next/` (or run `pnpm exec next typegen`) to clear it. On a Mac, keep the display awake while it runs, for example with `caffeinate -d -u -i pnpm verify`: with the display asleep, WebKit's clicks time out and the smoke tests fail for no fault of the code. The pull request runs the same steps in `.github/workflows/site.yml`, in two jobs: `site build` for the first five and `mutation` for the last. `workflows.test.ts` fails if CI and `pnpm verify` drift apart. The gates are:

- Coverage of 100% for statements, branches, functions and lines. `vitest.config.ts` names the source folders it measures, and `test-gates.test.ts` fails on a source file that coverage or mutation does not see.
- Every mutant killed, with the threshold in `stryker.config.mjs`. `pnpm mutation` is incremental and only for iteration. `pnpm verify` and CI run every mutant with `stryker.full.config.mjs`, which reads no incremental file.
- Every built page tested by Playwright in three browsers, with a page weight budget in `e2e/pages.spec.ts`. The budgets are the owner's, and a change to one is his to make.
- This guide, `README.md` and `CLAUDE.md` checked by `docs.test.ts`: the `pnpm` scripts they name exist, the steps of `pnpm verify` are the script's, the paths they name exist, and the Node and pnpm versions are `package.json`'s. The figures skill is checked by the same rules, apart from the versions, and must carry the spec's library table word for word.

The `deploy` and `smoke-live` jobs run only for a push to `main` or a run started by hand on `main`. Only `deploy` is given Pages access and an identity token; every other job, in both workflows, can only read the code, and `workflows.test.ts` fails if that changes or a job loses its time limit. `.github/workflows/links.yml` checks links to other sites every Monday and on request. A schedule runs only on the default branch, so it starts once the workflow is on `main`. It is not part of `pnpm verify`, because it depends on other people's servers.

Exclusions and disables are the exception: a coverage exclusion, a `v8 ignore` or a `Stryker disable` each carries its reason where it is made, and the owner is told, with the file and the reason, before one is added.

## Before a guide is published

A guide is checked by two fresh readers before it goes out. Each is an agent with no other context, so it reads only what it is given. The inputs are prepared first:

- For the fresh reader, the text of the page as the built page shows it, and five questions taken from the article's own headings, without their answers.
- For the captions-only reader, one file for each figure, holding that figure's captions, one for each step, in order.

Each agent writes its report to a file. The reports go to Michael as they come back, and the agent rewrites nothing in the guide: any change is his to decide.

### The fresh reader

Given the text of the page only. The reader's stated background and the five questions change with each article; the rest stays. This is the brief as it was given for the hash map guide, with the placeholders as written:

```text
You are a fresh reader. Read exactly one file and no other: `<page text file>` — it is the text of an article as a web page shows it. Do not open any other file, search the web or run code. You are a working programmer who knows Java but has never studied how a hash map is built.

Do two things:
(a) List what you could not follow, or had to read twice, quoting the exact sentence each time and saying in one line what tripped you. Be honest and specific; do not pad the list, and do not invent trouble where there was none.
(b) Answer these five questions from the article alone, in two or three sentences each. If the article did not teach you the answer, say so rather than using outside knowledge.
1. Why is a list of pairs not good enough, if it is correct?
2. Why does the map use `hash & (capacity - 1)` rather than `hash % capacity` to pick a bucket?
3. When does `ChainedHashMap` grow its table, and why?
4. What goes wrong with masking for keys such as `Float` whole numbers?
5. If resizing is O(n), how can `put` be O(1)?

Do not suggest rewrites. Write your report to `<report file>` and reply with only: the number of items under (a), and "written".
```

### The captions-only reader

Given the captions only, one file for each figure.

```text
You are a fresh reader. Read exactly these files and no others: `<one captions file per figure>`. Each holds the captions of one step-through figure from an article about `<the article's subject, in a few words>`, one caption per step, in order. You cannot see the pictures or the article. Do not open any other file, search the web or run code.

For each figure, read the captions in order as a story and say: where you lost the thread (quote the caption and its step number, and say in one line what was missing or what jumped); any term used before it was explained; any step whose caption seems to repeat the one before with nothing new. Then one line per figure: what you believe the figure showed, from the captions alone. Be honest and specific; do not pad, and do not invent trouble where there was none. Do not suggest rewrites.

Write your report to `<report file>` and reply with only: the number of places you lost the thread per figure, and "written".
```
