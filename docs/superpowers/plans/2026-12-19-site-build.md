# Site Build Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Michael's new personal site (homepage, guides, about, kit) in this repo as a fresh Next.js static export with the Lab notebook look, the tested figure player ported from the learning repo, and the hash map article as launch content.

**Architecture:** One Next.js app at the repo root, exported to static files for GitHub Pages at the root of `wrightm.github.io` (no base path). Articles are plain Markdown under `content/`, read at build time with `@mdx-js/mdx` in `md` format; a remark plugin swaps a figure's still image for a server component that reads the recorded trace and hands a client player its steps. One figure frame holds any drawing, chosen from a registry by the trace's `kind`; the same drawing component makes the page figure, the still and the video. No Fumadocs package is installed.

**Tech Stack:** Next.js 16.4.6, React 19.3.1, TypeScript 7.0.2, Tailwind 4.3.5, Motion 14.14.0, `@mdx-js/mdx` 3.1.1, rehype-raw 7.0.0, yaml 2.9.1, zod 4.6.7, mermaid 12.3.0, Remotion 4.0.545, Vitest 5.1.1 with coverage-v8, Testing Library, jsdom 29.1.1, Stryker 10.1.1 (vitest runner), Playwright 1.65.1, tsx 4.23.15, pnpm 10.30.3, Node 22.13 or later. Fonts: `@fontsource/newsreader` 5.3.1, `@fontsource/ibm-plex-sans` 5.3.1, `@fontsource/ibm-plex-mono` 5.3.2.

**Spec:** `docs/superpowers/specs/2026-12-19-site-design.md` (approved 2026-12-19). Mockup, theme C: `docs/superpowers/specs/2026-12-19-site-design/mockup-directions.html`. Read both before any task.

**Port source:** `/Users/michaelwright/dsa-and-system-design-patterns/site` (called `LEARN/site` below). "Port" means: copy the file and its test file, make the listed changes test-first, keep every existing test that still applies.

## Global Constraints

- Every dependency version in `package.json` is exact (no `^` or `~`); `pnpm-lock.yaml` is committed. Versions are the ones in Tech Stack; pnpm overrides `minimatch` 11.0.9 and `qs` 6.17.1; `ignoredBuiltDependencies: [esbuild]`.
- Gates hold from the first commit that adds code: test written first and seen to fail; 100% statements, branches, functions and lines over every source file; mutation score 100 with every mutant run; a smoke test for every built page; a targeted Playwright test for every interactive feature; committed stills match what the code draws; clean test output; one `pnpm verify`.
- An exclusion or disable (`vitest.config.ts` exclude, `/* v8 ignore */`, `// Stryker disable next-line`) carries its reason where it is made, and the task's report to Michael names the file and the reason. Carried over from the port, already known: `remotion/index.ts` (coverage and mutation), `stryker.ignorers.mjs` (mutation), one `ArrayDeclaration` in the frame, one `EqualityOperator` in `wrap`, two `ArrowFunction` in `Mermaid.tsx`. Any other is new and is reported.
- Only Motion is installed as a figure library. D3, Mafs, Three.js, React Three Fiber and ELK are allowed but not installed. React Flow and Cytoscape are refused.
- Tokens, exactly: background `#f6f8f8`; card and figure `#fdfefe`; text `#14201f`; softer `#33403f`; muted `#667574`; rules `#d5dedd`; accent `#c8401e`; code background `#edf2f1`; stage grid 22px squares in `#e7eeed`; corners 2px everywhere; figure frame 1.5px solid `#14201f` with a hard shadow 5px 5px `#d5dedd`. Term colours 1 to 6 (text on tint, with the two contrast corrections below): `#b1451b`/`#f7e3d8`, `#22577a`/`#dde9f1`, `#397654`/`#e0efe6`, `#6d4c8f`/`#ebe3f2`, `#8f2d56`/`#f4dfe8`, `#16696d`/`#d9eeee`.
- Type: headings Newsreader (weight 500 for the largest, tracking -0.015em, page title 52px); body IBM Plex Sans 17.5px / 1.68; labels and controls IBM Plex Sans; code IBM Plex Mono; captions Newsreader 17.5px. Fonts are self-hosted; the built site makes no third-party request.
- Widths: text column 720px, figures 900px, margin notes beside the text at 1060px and wider, inline below that.
- Nothing moves until the reader presses something. Movement is short and cuts under `prefers-reduced-motion`.
- A figure shows only state recorded from the real implementation. Traces are never hand-edited; stills are only ever written by `pnpm stills`.
- British spelling, plain language, `lang="en-GB"`. Standard Markdown; articles stay `.md`, where `<` and `{` are text.
- Nothing of a real sportsbook operator. Example diagrams use an invented operator and say so.
- Work happens on the branch `site-build`. Michael approved on 2026-12-19, for this build only: pushing `site-build`, creating `main` on GitHub from `dev` (the same content as today, so readers see no change), and one draft pull request from `site-build` into `main` so CI checks every task. Nothing else is approved: no merge to `main`, no repo setting, no other branch or pull request, without Michael approving that one step. The live site is not replaced until he asks.
- **Every task ends the same way:** `pnpm verify` passes in full locally (never the incremental `pnpm mutation` alone), the branch is pushed, and the draft pull request's checks are green before the next task starts. A check that passes locally and fails in CI is fixed in the task that caused it.
- **Two commits a task, so the order can be audited:** first the tests, failing (`Task N tests: …`), then the code that passes them (`Task N: …`). The task's report quotes the failing run's output. CI is expected to be red on the first of the pair and is only read on the second.
- **A port task reports its tests:** a table of every test name in the source test file against the ported file, with a reason for each one removed or changed. The reviewer checks the table against both files. A test is never dropped because it is hard to port.
- **Browsers:** Playwright runs three projects: `chromium` (desktop), `webkit` (desktop Safari) and `phone` (`devices["iPhone 15"]`). The page sweep and every figure test run in all three.
- **The look is checked two ways:** Playwright assertions on computed styles for the values this plan pins, and screenshots of `/kit/` (desktop and phone) shown to Michael after Tasks 3, 9, 14 and 16. There are no pixel-baseline screenshots: fonts render differently on macOS and on CI's Linux.
- Nothing is published outside GitHub without Michael approving the exact text.

## Decided by Michael on 2026-12-19

- **Contrast.** Three mockup pairs failed WCAG AA for text (4.5:1). He took the nearest passing values, so these replace the mockup's wherever they differ:

| Pair | Mockup | Ratio | Used instead | Ratio |
|---|---|---|---|---|
| Term 1 text on `#f7e3d8` | `#b3461b` | 4.45 | `#b1451b` | 4.53 |
| Term 3 text on `#e0efe6` | `#3b7a57` | 4.30 | `#397654` | 4.54 |
| Muted text on the code background `#edf2f1` | `#667574` | 4.26 | `#62706f` (token `mutedOnCode`, only on a code background) | 4.57 |

  Task 3's contrast test has no exceptions. Any other pair found failing is reported to him with the nearest passing value, not changed silently.
- **Execution:** subagent-driven (superpowers:subagent-driven-development).
- **Early push:** see Global Constraints.

## Decisions taken in this plan (the spec leaves them to the builder)

- **Markdown:** `@mdx-js/mdx` `evaluate` with `format: "md"`, front matter split off and parsed with `yaml`, checked with `zod`. No Fumadocs.
- **Layout:** `app/` routes, `components/` parts, `lib/` logic, `content/` published content, `fixtures/` content that is built into `/kit/` and tests but never published, `scripts/`, `remotion/`, `e2e/`.
- **Figure files** keep the learning repo's names so the article and traces copy unchanged: `content/guides/<path>/animations/<name>.trace.json` and `<name>.svg`; quoted Java in `content/guides/<path>/sources/`. A figure's id is `<path>/<name>`, for example `hash-map/put`.
- **Stills are served by a static route**, `/figures/<id>.svg`, read from `content/`. There is no copy step and no generated folder.
- **A step's address** is `#<name>-<n>`, counting from 1: `/guides/hash-map/#resize-17`.
- **Step dots** show progress and are not buttons (as in the mockup); with 43 steps they would be too small to press.
- **One palette.** With no dark theme, `LIGHT` and `THEMED` become one fixed palette, `NOTEBOOK`, used by the page, the still and the video.
- **Code blocks have no syntax colouring** at launch, as in the mockup. Added to the backlog in Task 1.
- **Mermaid theme:** `theme: "base"` with `themeVariables` from the tokens, plus site CSS for the five box classes.

## Review Focus

Conditions the spec implies but does not spell out, most likely to bite first. Each is pinned to a test in the task named.

1. **A page on a 360px phone.** Nothing forces the page wider than the screen: figures scale, code scrolls inside its block. Task 16, `e2e/pages.spec.ts`.
2. **A step address that is wrong** (`#put-0`, `#put-99`, `#put-x`, `#other-2`). The figure opens at step 1 with no error. Task 6 (unit) and Task 9 (Playwright).
3. **Two figures on one page.** Arrow keys move only the figure that has focus; an address moves only the figure it names. Task 9.
4. **Content that contradicts itself:** a part naming an undeclared series, two parts with the same number, a standalone article whose slug is a series slug, a popular entry naming no article. The build fails naming the file. Task 12.
5. **Titles and summaries with `&`, `<` or quotes.** The Atom feed stays well-formed and the page title is not double-escaped. Task 15.

---

## File map

```
app/            layout.tsx, global.css, page.tsx, not-found.tsx, about/page.tsx, kit/page.tsx,
                guides/page.tsx, guides/[...slug]/page.tsx,
                figures/[...id]/route.ts, og/[...slug]/route.tsx, feed.xml/route.ts
components/     Header, Kicker, Term, MarginNote, SeriesCard, SeriesNav, ArticleView,
                FigureFrame, Figure, HashTablePlayer, SourceExcerpt, Mermaid
lib/            site.ts, tokens.ts, read-json.ts, posix.ts
lib/player/     reducer.ts, address.ts
lib/trace/      types.ts, validate.ts
lib/figures/    registry.ts, name.ts, load.ts
lib/render/     stills.tsx, hash-table/{layout.ts, palette.ts, HashTableSvg.tsx}
lib/content/    frontmatter.ts, guides.ts, series.ts, popular.ts, reading.ts
lib/markdown/   render.tsx, remark-figures.ts, remark-mermaid.ts, components.tsx
lib/            og.ts, feed.ts, mermaid-theme.ts
scripts/        serve.ts, render-stills.tsx, render-video.ts, run/*.ts
remotion/       index.ts, Root.tsx, TraceVideo.tsx, interpolate.ts
content/        series.yaml, popular.yaml, about.md, guides/hash-map/...
fixtures/       content/ (an example series with two parts), diagrams/ (six .mmd files)
e2e/            pages.spec.ts, smoke.spec.ts
docs/           backlog.md, superpowers/
```

---

### Task 1: Branch, clean slate and the backlog

**Files:**
- Create: `docs/backlog.md`
- Modify: `.gitignore`
- Delete: `.flowconfig`, `.travis.yml`, `package.json`, `package-lock.json`, `yarn.lock`, `public/`, `src/`, old `README.md` (kept: `.nojekyll`)

- [ ] **Step 1:** `git switch -c site-build dev`. History stays; the old app goes in this branch's first commit.
- [ ] **Step 2:** Delete the files listed. Replace `.gitignore` with: `node_modules/`, `.next/`, `out/`, `reports/`, `.stryker-tmp/`, `test-results/`, `playwright-report/`, `next-env.d.ts`, `.superpowers/`, `.DS_Store`, `.idea`.
- [ ] **Step 3:** Write `docs/backlog.md`. Sections in this order: a one-paragraph purpose; "Rules" (the four rules from the spec's "Deferred work, and where it is kept", word for word); "Deferred" (the spec's table copied row for row, all 24, same four columns); "Decided against" (heading, columns Item / Reason / Date, no rows). Add two rows to "Deferred" for this plan's own deferrals: `Syntax colouring in code blocks | The mockup has none; a highlighter is a new dependency | When Michael asks, or the first article where plain code is hard to read | Site` and `Noticing when a copied trace or source file has changed in the learning repo | The site repo cannot see the learning repo; the provenance test only catches edits made here | With the pipeline | Pipeline`.
- [ ] **Step 4:** Verify: `grep -c '^| ' docs/backlog.md` prints 28 (26 deferred rows and the header row of each of the two tables; the `|---|` lines do not match).
- [ ] **Step 5:** Commit: `Start the new site: remove the old app, add the backlog` (include `docs/superpowers/` so the spec, mockup and plan travel with the branch).

### Task 2: Toolchain and gates on a one-page site

The deliverable is `pnpm verify` passing, with every gate live, on a site that has a homepage stub and a 404.

**Files:**
- Create: `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `stryker.config.mjs`, `stryker.ignorers.mjs`, `playwright.config.ts`, `CLAUDE.md`, `.github/workflows/site.yml`, `.github/dependabot.yml`
- Create: `lib/site.ts`, `lib/read-json.ts`, `lib/posix.ts`, `scripts/serve.ts`, `scripts/run/serve.ts`, `test/temp.ts`, `app/layout.tsx`, `app/global.css`, `app/page.tsx`, `app/not-found.tsx`
- Test: `test-gates.test.ts`, `figure-libraries.test.ts`, `backlog.test.ts`, `workflows.test.ts`, `stryker.ignorers.test.ts`, `lib/site.test.ts`, `lib/read-json.test.ts`, `lib/posix.test.ts`, `scripts/serve.test.ts`, `app/*.test.tsx`, `e2e/pages.spec.ts`

**Interfaces:**
- Produces: `HOST = "https://wrightm.github.io"`, `SITE_NAME = "Michael Wright"`, `GITHUB = "https://github.com/wrightm"`, `LINKEDIN = "https://www.linkedin.com/in/drmwright"`, `absolute(path: string): string` in `lib/site.ts`; `readJson(file: string, shown: string): unknown`; scripts `build`, `serve`, `e2e`, `test`, `test:coverage`, `typecheck`, `mutation`, `mutation:full`, `verify`.

- [ ] **Step 1: Scaffold config.** `package.json` (`"private": true`, `"type": "module"`, `packageManager: pnpm@10.30.3`, `engines.node: ">=22.13"`), scripts as in `LEARN/site/package.json` minus `collect`, with `typecheck` = `tsc --noEmit` and `verify` = `pnpm typecheck && pnpm test:coverage && pnpm build && pnpm exec playwright test && pnpm mutation:full`. `next.config.ts`: `output: "export"`, `trailingSlash: true`, `images.unoptimized: true`, no `basePath`. Port `vitest.config.ts` and `stryker.config.mjs` without the Fumadocs alias, `server.deps.inline`, `mdx-components.tsx`, `source.config.ts`, `/.venv`, `/.generated`, `/.source`, `/public/generated`; add `fixtures` and `docs` beside `content` in the skipped folders and ignore patterns. Port `stryker.ignorers.mjs`, `playwright.config.ts`, `scripts/serve.ts`, `lib/read-json.ts`, `lib/posix.ts`, `test/temp.ts` with their tests, unchanged apart from paths.
- [ ] **Step 2: Write the failing gate tests.**

```ts
// test-gates.test.ts: port LEARN/site/test-gates.test.ts; SKIPPED_FOLDERS adds "fixtures", "docs";
// drop ".source", ".generated", ".venv"; "finds the site's source files" expects "lib/site.ts".

// figure-libraries.test.ts
const ALLOWED = ["motion", "d3-scale", "d3-shape", "d3-hierarchy", "d3-force", "mafs", "three",
  "@react-three/fiber", "elkjs", "mermaid", "remotion"];
const REFUSED = { reactflow: "...", "@xyflow/react": "...", cytoscape: "..." }; // reasons from the spec's table
it("refuses a refused library and says why", () =>
  expect(check({ dependencies: { cytoscape: "3.0.0" } })).toEqual([expect.stringContaining("runs graph algorithms itself")]));
it("refuses a figure library that is on neither list, and names the allowed list", () =>
  expect(check({ devDependencies: { "vis-network": "1.0.0" } })[0]).toContain("motion, d3-scale"));
it("passes this repo's package.json", () => expect(check(readJson("package.json", "package.json"))).toEqual([]));
// "figure library" = any name in REFUSED, or matching FIGURE_LIKE:
// /^(d3|three|@react-three|cytoscape|reactflow|@xyflow|vis-|sigma|konva|pixi|chart|echarts|recharts|plotly|mafs|elk|dagre|gojs|jointjs|mermaid|motion|framer-motion|gsap|animejs|remotion|@remotion)/

// backlog.test.ts
it("every deferred row says what, why, trigger and owner", ...); // four non-empty cells per row
it("keeps a Decided against list", ...);
```

`check(pkg): string[]` lives in `lib/figure-libraries.ts` so it is covered and mutated; `@remotion/*` is allowed by prefix.

- [ ] **Step 3: Write failing tests for the stub pages**, then the pages: `app/layout.tsx` (`<html lang="en-GB">`, metadata title template `%s · Michael Wright`), `app/page.tsx` (one `h1`), `app/not-found.tsx` (one `h1` "Page not found", a link home).
- [ ] **Step 4: Port `e2e/pages.spec.ts`.** Keep every per-page check. Remove the Fumadocs sidebar assertions and the fixed page list; instead assert the set of pages found equals an `EXPECTED` list in the spec file (starting `["/"]`), so a missing page fails as loudly as an extra one. A fragment resolves if an element has that id, or it matches `<id>-<n>` for a figure with `data-steps >= n` (used from Task 9). Add an accessibility scan to the sweep with `@axe-core/playwright` (a new dev dependency: pin the exact current version from `npm view`): each page has no violation of the `wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa` rule sets. `playwright.config.ts` defines the three projects from Global Constraints.
- [ ] **Step 5: Write `CLAUDE.md`** with: what the repo is; the anti-goals from the spec, word for word; British spelling and plain language; a pointer to the diagram standard in the learning repo; "Figures" (the three sentences of the spec's rule, and that `figure-libraries.test.ts` enforces it); "Testing the site" (carried over from the learning repo's `CLAUDE.md` section of that name, with `pnpm verify`'s steps as defined here); "The backlog" (the four rules); "Pull requests and `main`" (nothing merges or deploys without Michael asking).
- [ ] **Step 6: CI.** Failing test first, `workflows.test.ts`: every `uses:` in `.github/workflows/*.yml` is pinned to a 40-character commit hash followed by a `# v…` comment; the `site build` job's run steps contain `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`, `pnpm exec playwright test`, and the `mutation` job `pnpm mutation:full`, so CI cannot drift from `pnpm verify`. Then write the workflow. `site.yml`: on `pull_request` and on push to `main`; jobs `site build` (uploads the Pages artifact on `main` only), `mutation`, `deploy` (`main` only, needs both, environment `github-pages`), `smoke-live` (after deploy, `SMOKE_ORIGIN=https://wrightm.github.io`). Action pins, copied from `LEARN/.github/workflows/site.yml`: checkout `3d3c42e5aac5ba805825da76410c181273ba90b1` v7.0.1; pnpm/action-setup `73e46992e05b19abd31f2f3c20e0e7370d762115` v6.1.1; setup-node `949feb2413d6458794dcd2491c4babbbce0c15c1` v7.1.0; upload-artifact `cf430e030ddbb5b0abf93d22962f4752f3646cd9` v7.0.2; configure-pages `45bfe0192ca1faeb007ade9deae92b16b8254a0d` v6.0.0; upload-pages-artifact `fc324d3547104276b827a68afc52ff2a11cc49c9` v5.0.0; deploy-pages `368f82528645a54fb793d4d04e342629a3f51346` v5.0.1. Dependabot: `github-actions` and `npm`, weekly. The deploy job exists but never runs during the build: it needs a push to `main`, and Pages set to GitHub Actions, which are steps in the launch runbook. Install all three Playwright browsers in the `site build` job.
- [ ] **Step 7:** Run `pnpm install && pnpm verify`. Expected: typecheck clean; coverage 100% ×4; build writes `out/index.html` and `out/404.html`; Playwright passes for 1 page plus the 404 test in each of the three projects, with no axe violation; Stryker reports every mutant killed.
- [ ] **Step 8:** Commit (tests, then code). Push `site-build`; create `main` on GitHub from `dev` (`git push origin dev:main`); open the draft pull request, titled `New site (draft: do not merge)`, with a body saying it is not to be merged until Michael asks. Check that `site build` and `mutation` go green, and report their results with the local numbers.

### Task 2A: Prove the plan's assumptions

This plan rests on six claims taken from reading, not from running anything. Each gets a throwaway proof before work is built on it. Nothing from this task is kept except a short record.

**Files:** Create: `docs/superpowers/plans/2026-12-19-site-build-spikes.md` (the record). Everything else is written in a scratch worktree and discarded.

- [ ] **Step 1:** For each claim, write the smallest test or build that would fail if it were false, run it, and record the command, the output and the verdict:
  1. `@mdx-js/mdx` `evaluate` with `format: "md"` keeps an `mdxJsxFlowElement` inserted by a remark plugin and renders the component given for it, while `a < b and {x}` in the same file stays text.
  2. `next build` with `output: "export"` writes a file for a `force-static` catch-all route whose last segment ends in `.svg`, and `scripts/serve.ts` serves it as `image/svg+xml`.
  3. `ImageResponse` from `next/og` renders text in a font loaded from a `@fontsource` `.woff` file.
  4. Mermaid 12.3.0 puts the class given with `:::person` on the node's group in the rendered SVG, where page CSS can select it, with `securityLevel: "strict"`.
  5. The versions in Tech Stack install together without Fumadocs, and `pnpm verify` runs (Task 2 already shows this; record it).
  6. IBM Plex Mono at 13px advances 7.8px a character in Chromium and in WebKit (`getComputedTextLength` of a 10-character string is 78, within 0.5).
- [ ] **Step 2: If a claim is false, stop.** Tell Michael which one, what was seen, and the options. Do not work around it and do not carry on to the tasks that depend on it (1: Tasks 13, 14, 17; 2: Tasks 10, 11; 3: Task 15; 4: Task 13; 6: Task 7).
- [ ] **Step 3:** Commit the record only.

### Task 3: Tokens, fonts and the page shell

**Files:**
- Create: `lib/tokens.ts`, `components/Header.tsx`, `components/Kicker.tsx`
- Modify: `app/global.css`, `app/layout.tsx`
- Test: `lib/tokens.test.ts`, `components/Header.test.tsx`, `components/Kicker.test.tsx`, `e2e/smoke.spec.ts`

**Interfaces:**
- Produces: `TOKENS: { bg, card, text, soft, muted, mutedOnCode, rule, accent, code, grid }` (hex strings), `TERMS: readonly { text: string; tint: string }[]` (six), `FONT: { serif, sans, mono }` (CSS font stacks ending in a generic family), `contrast(a: string, b: string): number`; CSS variables `--bg`, `--card`, `--text`, `--soft`, `--muted`, `--rule`, `--accent`, `--code`, `--grid`, `--term-1`…`--term-6`, `--tint-1`…`--tint-6`; classes `.wrap` (720px) and `.wide` (900px).

- [ ] **Step 1: Failing tests.**

```ts
it.each(TEXT_PAIRS)("%s on %s meets AA", (fg, bg) => expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5));
// TEXT_PAIRS: text, soft, muted, accent on bg and on card; text and mutedOnCode on code;
// "#ffffff" on accent; each TERMS[i].text on its tint.
it("contrast of black on white is 21", () => expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5));
it("global.css carries every token", () => { /* each TOKENS and TERMS value appears as its variable's value */ });
```

Header: renders the name linking to `/`, and links "Guides" (`/guides/`), "About" (`/about/`), "GitHub" (`GITHUB`), "LinkedIn" (`LINKEDIN`) inside one `<nav aria-label="Site">`. Kicker: renders its text in a `<p>`.

- [ ] **Step 2:** Run; the token tests fail (no file).
- [ ] **Step 3:** Implement. Values per Global Constraints and "Decided by Michael on 2026-12-19". Import the three font packages' CSS in `app/layout.tsx` (Newsreader 400, 500, 600 and 400 italic; Plex Sans 400, 600; Plex Mono 400, 600). In `global.css` set the base type, `.wrap`, `.wide`, link, rule, `pre`, table and focus-visible styles from the mockup's theme C block. Header spacing from the mockup's `.nav`.
- [ ] **Step 4: Smoke test** in `e2e/smoke.spec.ts`: "no request leaves the site" (collect every request on `/`; each URL's origin is the page's) and "the page title is set in Newsreader" (`getComputedStyle(h1).fontFamily` starts with `Newsreader`, and `document.fonts.check('52px Newsreader')` is true).
- [ ] **Step 5: The look.** Playwright, computed styles on `/`: `body` background `rgb(246, 248, 248)`, colour `rgb(20, 32, 31)`, font size `17.5px`, line height `29.4px`; `h1` font size `52px`, weight `500`, letter spacing `-0.78px`; `.wrap` is 720px wide at 1280px; a link's colour is `rgb(200, 64, 30)`.
- [ ] **Step 6:** `pnpm verify`; commit `Tokens, fonts and the page shell`; push. Send Michael desktop and phone screenshots of `/` and wait for his word on the type and colours before Task 4.

### Task 4: Prose parts and the start of `/kit/`

**Files:**
- Create: `components/Term.tsx`, `components/MarginNote.tsx`, `app/kit/page.tsx`, `lib/kit.ts`
- Test: matching `.test.tsx` files, `lib/kit.test.ts`

**Interfaces:**
- Produces: `Term({ colour, children }: { colour: 1|2|3|4|5|6; children: ReactNode })` (a `<span class="term" data-colour>`); `MarginNote({ children })` (an `<aside class="note">`); `KIT_PARTS: readonly string[]` = `["Header", "Kicker", "Figure frame", "Step caption", "Coloured term", "Margin note", "Code block", "Source excerpt", "Series card", "Series navigation", "Diagram"]`; the kit page renders one `<section aria-labelledby>` per part built so far, each with an `h2` whose text is the part's name.

- [ ] **Step 1: Failing tests.** Term sets `data-colour="3"` and renders children; MarginNote is an `aside`; kit page: every `h2` text is in `KIT_PARTS`, in `KIT_PARTS` order, with sections for Header, Kicker, Coloured term (all six), Margin note, Code block (a `pre` and a table).
- [ ] **Step 2–4:** Run, implement, run. Styles from the mockup's `.t` and `.note` (absolute to the right of the column from 1060px, inline below). Add `/kit/` to `EXPECTED` in `e2e/pages.spec.ts`.
- [ ] **Step 5: Smoke test:** at 1280px a margin note's left edge is right of the text column's right edge; at 800px it is inside the column.
- [ ] **Step 6:** `pnpm verify`; commit.

### Task 5: Trace types and validation

**Files:**
- Create (port): `lib/trace/types.ts`, `lib/trace/validate.ts`
- Test (port): `lib/trace/validate.test.ts`

**Interfaces:**
- Produces: the ported hash-table types; `HashTableTrace` (the old `Trace`); `Trace = HashTableTrace` written as a union over `kind` with one member; `TraceOf<K extends Trace["kind"]>`; `validateTrace(json: unknown, file: string): Trace`.

- [ ] **Step 1:** Copy both files and the test. Add failing tests: a trace with `steps: []` is rejected with `"<file>: a trace needs at least one step"`; a step whose `source` is neither `null` nor `{ file, line }` is rejected naming the step's index.
- [ ] **Step 2–4:** Run, implement, run.
- [ ] **Step 5:** `pnpm verify`; commit.

### Task 6: Player state and step addresses

**Files:**
- Create (port): `lib/player/reducer.ts`; create: `lib/player/address.ts`
- Test: `lib/player/reducer.test.ts` (port), `lib/player/address.test.ts`

**Interfaces:**
- Produces: `playerReducer(state: PlayerState, action: PlayerAction, stepCount: number): PlayerState` unchanged; `stepAddress(name: string, index: number): string` (zero-based index in, `"#put-3"` out for index 2); `parseStepAddress(hash: string, name: string, stepCount: number): number | null` (zero-based index, or `null`).

- [ ] **Step 1: Failing tests** (Review Focus 2):

```ts
expect(stepAddress("put", 2)).toBe("#put-3");
expect(parseStepAddress("#put-3", "put", 13)).toBe(2);
it.each(["", "#put", "#put-0", "#put-14", "#put-x", "#put-3x", "#put--1", "#other-2", "#put-03 "])(
  "%s names no step", (hash) => expect(parseStepAddress(hash, "put", 13)).toBeNull());
expect(parseStepAddress("#high-bits-32", "high-bits", 32)).toBe(31); // a name with a hyphen
```

- [ ] **Step 2–4:** Run, implement, run. The reducer keeps its play, pause, tick and speed actions and their tests: the backlog's Play button uses them.
- [ ] **Step 5:** Commit.

### Task 7: The hash table drawing in the Lab notebook look

**Files:**
- Create (port): `lib/render/hash-table/layout.ts`, `palette.ts`, `HashTableSvg.tsx`
- Test (port): `layout.test.ts`, `palette.test.ts`, `HashTableSvg.test.tsx`, `HashTableSvg.motion.test.tsx`

**Interfaces:**
- Consumes: `TOKENS`, `TERMS`, `FONT`, `contrast`.
- Produces: `layoutTrace(states: HashTableState[], layout: Layout): Scene[]`, `slimState`, `LayoutState`, `Scene` unchanged; `Palette` type unchanged; `NOTEBOOK: Palette` (replaces `LIGHT` and `THEMED`); `HashTableSvg({ scene, palette, positions?, animate, label? })` and `HashTableDrawing` unchanged in shape.

- [ ] **Step 1:** Copy the six files. Failing palette tests:

```ts
expect(NOTEBOOK).toMatchObject({
  font: FONT.mono, text: TOKENS.text, muted: TOKENS.muted,
  bucketFill: TOKENS.code, bucketStroke: TOKENS.muted,       // muted, not rule: a box edge needs 3:1
  nodeFill: TOKENS.card, nodeStroke: TOKENS.text, link: TOKENS.muted,
  focus: TOKENS.accent,
  newFill: TERMS[2].tint, newStroke: TERMS[2].text,          // term 3, green
  pipelineFill: TERMS[1].tint, pipelineStroke: TERMS[1].text, // term 2, blue
  heat: [TOKENS.card, TERMS[5].tint, "#78acae", TERMS[5].text, TOKENS.text], // term 6, teal
});
it("every edge that carries meaning has 3:1 against what it sits on", ...); // bucketStroke/card, nodeStroke/nodeFill, newStroke/newFill, pipelineStroke/pipelineFill, link/card
```

Drawing tests to add: every `rx` and `ry` is `2`; a focused grid cell has two strokes, an inner one in `palette.focus` and an outer 1px one in `palette.nodeFill`, so the accent reads on dark heat bands (accent on the two darkest bands is under 3:1 alone).

- [ ] **Step 2–4:** Run, implement, run. `CHAR_W` in `layout.ts` is the advance width of IBM Plex Mono at 13px, 7.8 (every Plex Mono glyph advances 600 units per 1000); the existing layout tests stay unchanged. Confirm in Task 10's Playwright test that the longest key in `put` fits inside its node (`getBBox` of the text within the rect's).
- [ ] **Step 5:** `pnpm verify`; commit. These colours are a proposal: Michael approves them at the checkpoint after Task 16.

### Task 8: Source excerpt

**Files:** Create (port): `components/SourceExcerpt.tsx`; Test (port): `components/SourceExcerpt.test.tsx`.

**Interfaces:**
- Produces: `Excerpt = { file: string; line: number; start: number; lines: string[] }`, `CONTEXT_LINES = 3`, `SourceExcerpt({ excerpt }: { excerpt: Excerpt | null })`.

- [ ] **Step 1:** Copy both. Restyle only: code background, 2px corners, the current line marked with a 2px accent rule on its left, line numbers in `mutedOnCode`. Add a failing test that the current line carries `data-current` and that no other line does; keep the rest.
- [ ] **Step 2–5:** Run, implement, run; add a "Source excerpt" section to `/kit/`; commit.

### Task 9: The figure frame

**Files:**
- Create: `components/FigureFrame.tsx` (ported from `LEARN/site/components/Player.tsx`)
- Test: `components/FigureFrame.test.tsx`, `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `playerReducer`, `stepAddress`, `parseStepAddress`.
- Produces:

```ts
export type FrameStep = { caption: string };
export function FigureFrame<S extends FrameStep>(props: {
  name: string;                  // the figure's id on the page, and its address prefix
  title: string;
  steps: S[];
  renderStep(step: S, previous: S | null, reducedMotion: boolean): ReactNode;
  code?(step: S): ReactNode;     // when given, the frame shows a "Show code" switch
  link?: { href: string; text: string }; // the homepage's "Read the part →"
}): ReactElement;
```

Markup: `<figure id={name} data-figure data-steps={steps.length} tabIndex={0} aria-label={"Figure: " + title}>`; a top label with the title; `.stage` holding `renderStep`; a caption `<p aria-live="polite">` beginning `<b>Step N of M</b>`; controls "◀ Back", dots (`aria-hidden`, dot `i` on when `i <= index`), "Next ▶" (the accent button). Back and Next use `aria-disabled` at the ends so focus is kept.

- [ ] **Step 1: Failing unit tests** (jsdom):
  - starts at step 1: caption contains "Step 1 of 3" and the first caption's text.
  - Next, then Back, move one step; at the last step Next is `aria-disabled="true"`, pressing it changes nothing and it keeps focus; same for Back at the first.
  - ArrowRight and ArrowLeft on the focused figure step; with Ctrl, Meta or Alt held they do nothing; Home, End and Space do nothing.
  - **Two figures** (Review Focus 3): render two frames; ArrowRight with focus in the first leaves the second at "Step 1 of".
  - no Play button, no speed control, no range input is rendered.
  - "Show code" is absent without `code`; with it, a button with `aria-pressed="false"` on load; pressing shows `code(step)`, pressing again hides it; the code follows the step.
  - address: with `location.hash = "#fig-2"` on mount the frame opens at step 2; `#fig-99` and `#other-2` open at step 1; after pressing Next, `location.hash` is `stepAddress(name, index)` and `history.length` has not grown (it uses `replaceState`); a `hashchange` to `#fig-3` moves to step 3. Before any press the hash is not written.
  - reduced motion: `renderStep` receives `true` when `prefers-reduced-motion: reduce` matches.
  - a single-step figure: both buttons `aria-disabled`, one dot.
- [ ] **Step 2–4:** Run, implement, run. Styles from the mockup's figure block (`.fig-top`, `.stage` with the 22px grid, `.cap` min-height 76px, `.ctl`).
- [ ] **Step 5:** Add "Figure frame" and "Step caption" sections to `/kit/` using a three-step frame whose stage shows the step's caption as text. **Playwright:** on `/kit/`, Next changes the caption; loading `/kit/#<name>-2` opens that figure at step 2 and `/kit/#<name>-99` at step 1 with no console error; the figure's buttons are reachable by Tab and show a visible focus outline. **The look:** the figure's border is `1.5px solid rgb(20, 32, 31)`, its box shadow is `rgb(213, 222, 221) 5px 5px 0px 0px`, its border radius `2px`, it is 900px wide at 1280px; the stage's background image repeats every 22px; the Next button's background is `rgb(200, 64, 30)`; an "on" dot is `rgb(200, 64, 30)` and 8px across; the caption is in Newsreader at `17.5px`.
- [ ] **Step 6:** `pnpm verify`; commit; push. Send Michael desktop and phone screenshots of the frame on `/kit/` beside the mockup's figure.

### Task 10: Figures on a page: registry, loader, player and the no-JS still

**Files:**
- Create: `lib/figures/name.ts` (from `LEARN/site/lib/animation-name.ts`), `lib/figures/load.ts`, `lib/figures/registry.ts`, `components/HashTablePlayer.tsx` (port), `components/Figure.tsx` (from `Animation.tsx`), `app/figures/[...id]/route.ts`
- Copy unchanged from `LEARN` `data-structures/src/main/java/learn/ds/hashmap/`: `animations/put.trace.json`, `resize.trace.json`, `high-bits.trace.json` → `content/guides/hash-map/animations/`; `ChainedHashMap.java` → `content/guides/hash-map/sources/`; create `content/guides/hash-map/provenance.json`, `lib/figures/provenance.ts`
- Test: one `.test.ts(x)` per file created; `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `validateTrace`, `Trace`, `TraceOf`, `layoutTrace`, `slimState`, `NOTEBOOK`, `HashTableSvg`, `FigureFrame`, `SourceExcerpt`, `Excerpt`, `CONTEXT_LINES`, `readJson`.
- Produces:

```ts
// lib/figures/name.ts
export const FIGURE_ID: RegExp;            // one or more lower-case path segments, then a name: "hash-map/put"
export const FIGURE_IMAGE: RegExp;         // "animations/<name>.svg"
export function isFigureName(name: string): boolean;
// lib/figures/load.ts
export const CONTENT: string;              // absolute path of content/guides
export function tracePath(id: string, root?: string): string;
export function stillPath(id: string, root?: string): string;
export function loadTrace(id: string, root?: string): Trace;            // throws naming the file
export function excerptsOf(trace: Trace, id: string, root?: string): Record<string, Excerpt>; // keys "<file>:<line>"
export function figureIds(root?: string): string[];                     // every committed trace, sorted
// lib/figures/registry.ts
export type FigureMeta = { name: string; title: string; excerpts: Record<string, Excerpt>; link?: { href: string; text: string } };
export type FigureKind<T extends Trace> = {
  prepare(trace: T): unknown;                                  // server side: what the client needs, slimmed
  Player: ComponentType<{ meta: FigureMeta; data: never }>;    // a client component
  drawing(trace: T, step: number): ReactElement;               // one step, for the still
};
export const FIGURES: { [K in Trace["kind"]]: FigureKind<TraceOf<K>> };
// components/Figure.tsx (server component)
export function Figure(props: { id: string; alt: string; root?: string; link?: FigureMeta["link"] }): ReactElement;
```

`Figure` renders `<div data-figure-player>` with the kind's `Player`, then `<noscript>` holding a style that hides `[data-figure-player]`, `<img src="/figures/<id>.svg" alt>` and an `<ol>` of every step's caption, each `<li id="<name>-<n>">`. The route is `force-static`; `generateStaticParams` returns `figureIds()` with `.svg` on the last segment; `GET` returns the committed still with `content-type: image/svg+xml`, or 404.

- [ ] **Step 0: Copy from one commit.** In the learning repo, take the head of `origin/main` and read all four files from that commit (`git show <commit>:<path>`), never from the working tree, so the traces and the Java file they quote cannot be out of step. Write `provenance.json`: `{ "repo": "wrightm/dsa-and-system-design-patterns", "commit": "<40 characters>", "files": { "animations/put.trace.json": "<sha256>", … } }` for all four.
- [ ] **Step 1: Failing tests.** Provenance (`checkProvenance(guideDir: string): string[]` in `lib/figures/provenance.ts`, run over every guide folder that has an `animations/` or `sources/` folder): every trace and source file is listed; every listed file exists; each file's SHA-256 equals the recorded one, and the message says the file was edited by hand and must be copied again from the learning repo; `commit` is 40 hexadecimal characters; a guide with figures and no `provenance.json` fails. Every step's quoted line exists in the copied Java file (line no greater than the file's length) for all three traces. `loadTrace("nope/x")` throws naming `nope/x.trace.json`; `excerptsOf` for `hash-map/put` returns an excerpt of 7 lines around each quoted line, clipped at the file's ends, and throws naming the file when a step quotes a Java file that is not in `sources/`; `figureIds()` is `["hash-map/high-bits", "hash-map/put", "hash-map/resize"]`; `FIGURES` has an entry for every `kind` the trace type allows (a type-level check plus `Object.keys`); `Figure` output contains the player, and inside `noscript` the image with the alt text and 13 list items for `put`; the route's params and a 404 for an unknown id; `HashTablePlayer` tests ported, with `animate` false under reduced motion and a "Show code" switch only when some step has a source line.
- [ ] **Step 2–4:** Run, implement, run. Data passed to the client is slimmed with `slimState` as now (`high-bits` is 1.16 MB on disk).
- [ ] **Step 5:** Add both layouts to `/kit/` under "Figure frame": `hash-map/put` (chains) and `hash-map/high-bits` (grid). **Playwright:** Next on `put` changes the drawing and the caption; "Show code" shows a line of `ChainedHashMap.java` and it changes with the step; under `reducedMotion: "reduce"` a step changes with no tween (port the existing Motion test); the longest key in `put` fits inside its node. The test with JavaScript off belongs to Task 11, where the stills first exist; here the `noscript` markup is covered by the unit test, and no test is skipped or marked to be fixed later.
- [ ] **Step 6:** `pnpm verify`; commit.

### Task 11: Stills drawn by the site

**Files:**
- Create (port): `lib/render/stills.tsx`, `scripts/render-stills.tsx`, `scripts/run/render-stills.ts`
- Create by running: `content/guides/hash-map/animations/{put,resize,high-bits}.svg`
- Test: `lib/render/stills.test.tsx`, `scripts/render-stills.test.tsx`, `stills-fresh.test.ts`

**Interfaces:**
- Consumes: `FIGURES`, `figureIds`, `loadTrace`, `stillPath`, `TOKENS`, `FONT`.
- Produces: `renderStill(trace: Trace): string` (a standalone, deterministic SVG of the last step); `main(deps: StillsDeps): number`; script `stills`.

- [ ] **Step 1: Failing tests.** Ported tests, changed where the look changes: the still's background is `TOKENS.card` inside a 1.5px `TOKENS.text` frame; the title is in the serif stack and the caption in the serif stack at 17.5px; the note reads "Step through this figure at wrightm.github.io"; the drawing comes from `FIGURES[trace.kind].drawing(trace, last)`; two calls give the same string. `findTraces` uses `figureIds()`, not `git ls-files`. `stills-fresh.test.ts`: for every figure id, the committed `.svg` equals `renderStill(loadTrace(id))`, and the failure message says to run `pnpm stills`.
- [ ] **Step 2–4:** Run, implement, run `pnpm stills`, run again (expect "unchanged" three times).
- [ ] **Step 5: Playwright, with JavaScript off:** on `/kit/` the still's `<img>` for `put` loads, the player is hidden and 13 captions are listed. Extend `e2e/pages.spec.ts`: each `noscript` still on a page is built, and there is one player per still.
- [ ] **Step 6:** `pnpm verify`; commit the code and the three stills together.

### Task 12: Content: front matter, guides, series and popular

**Files:**
- Create: `lib/content/frontmatter.ts`, `guides.ts`, `series.ts`, `popular.ts`, `reading.ts`; `content/series.yaml`, `content/popular.yaml`; `fixtures/content/series.yaml`, `fixtures/content/popular.yaml`, `fixtures/content/guides/example/first-part/index.md`, `fixtures/content/guides/example/second-part/index.md`, `fixtures/content/guides/alone/index.md`
- Test: one `.test.ts` per `lib/content` file

**Interfaces:**
- Produces:

```ts
export type FrontMatter = { title: string; summary: string; date: string /* YYYY-MM-DD */; tags: string[];
  series?: string; part?: number };
export function splitFrontMatter(text: string, file: string): { data: FrontMatter; body: string };
export type Series = { slug: string; title: string; summary: string };
export type Guide = FrontMatter & { path: string /* "hash-map" or "example/first-part" */; url: string;
  body: string; minutes: number; figures: number };
export type Library = { series: (Series & { parts: Guide[] })[]; standalone: Guide[]; all: Guide[] /* newest first */;
  popular: Guide[] };
export function loadLibrary(root?: string): Library;   // root defaults to content/; throws on any contradiction
export function neighbours(library: Library, guide: Guide): { previous: Guide | null; next: Guide | null };
export function readingMinutes(body: string): number;  // words / 200, rounded up, at least 1; code blocks not counted
export function figureCount(body: string): number;     // images matching FIGURE_IMAGE
export const FIXTURES: string;                         // absolute path of fixtures/content
```

`content/series.yaml` declares one series: slug `lucene`, title "The Definitive Guide to Lucene", summary to be Michael's (placeholder: "How Lucene works, taken apart one structure at a time."). `content/popular.yaml` is an empty list. The fixture series is slug `example`, title "An example series", with two parts; the fixture articles' first line of prose says they are fixtures and are never published.

- [ ] **Step 0: Spelling.** Add `cspell` and `@cspell/dict-en-gb` as dev dependencies (exact current versions from `npm view`), `cspell.json` (language `en-GB`, files `content/**/*.{md,yaml}`, code blocks and inline code ignored, a word list in `cspell.words.txt` for names such as `Lucene` and `HashMap`), and the script `spell` = `cspell --no-progress`. `pnpm verify` becomes `pnpm spell && pnpm typecheck && …`; the `site build` job runs it; extend `workflows.test.ts` first so it fails until the job does. A word is added to the list only when it is a name or a term of art, never to quieten a misspelling.
- [ ] **Step 1: Failing tests**, including Review Focus 4, each asserting the message names the file:
  - a missing `title`, a `date` that is not `YYYY-MM-DD`, `tags` not a list, an unknown key (so a stray `status` or `prerequisites` from the learning repo is caught).
  - `series` without `part`, `part` without `series`, `part` below 1 or not a whole number.
  - a part whose `series` is not in `series.yaml`; two parts of one series with the same `part`; a part not in a folder named for its series; a standalone guide whose slug equals a series slug.
  - `popular.yaml` naming a path that is no guide.
  - a body beginning with `---` but no closing fence.
  - the real `content/`: `lucene` has no parts, `popular` is empty. The fixtures: `example` has parts 1 and 2 in order; `neighbours` of part 1 is `{ previous: null, next: part 2 }`; a standalone guide has neither.
  - `readingMinutes` and `figureCount` on small inputs.
- [ ] **Step 2–4:** Run, implement, run.
- [ ] **Step 5:** Commit.

### Task 13: Markdown to page: figures, diagrams and plain text

**Files:**
- Create: `lib/markdown/render.tsx`, `remark-figures.ts` (from `LEARN/site/lib/remark-animations.ts`), `remark-mermaid.ts`, `components.tsx`; port `components/Mermaid.tsx`; create `lib/mermaid-theme.ts`, `fixtures/diagrams/{context,containers,components,code,sequence,states}.mmd`
- Test: one per file; `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `Figure`, `FIGURE_IMAGE`, `tracePath`, `TOKENS`, `FONT`.
- Produces:

```ts
export function remarkFigures(options: { path: string; root: string }): Transformer;  // image "animations/<name>.svg" → <Figure id="<path>/<name>" alt>
export function remarkMermaid(): Transformer;                                          // ```mermaid → <Mermaid chart>
export async function renderMarkdown(body: string, options: { path: string; root: string; github?: string }): Promise<ReactElement>;
export const MERMAID_CONFIG: MermaidConfig;   // theme "base", themeVariables from TOKENS, fontFamily FONT.sans, securityLevel "strict"
export function Mermaid({ chart }: { chart: string }): ReactElement;
```

`github` is the base that relative links to files outside the site are resolved against (Task 17 uses it for the hash map's Java links); links that start with `/`, `#` or a scheme are left alone.

- [ ] **Step 1: Failing tests.**
  - `renderMarkdown("a < b and {x}")` renders the text `a < b and {x}`; an inline `<kbd>` passes through as an element (rehype-raw).
  - a figure image becomes a `Figure` with the right id and alt; a figure image with no alt, with no committed trace, or inside a list throws naming the page and the image (ported cases).
  - a `mermaid` block becomes `Mermaid` with the chart text; any other code block stays a `pre > code`.
  - a relative link `ChainedHashMap.java` with `github: "https://github.com/o/r/blob/main/x/"` becomes that address joined; `../../y.md` resolves upward; without `github` a relative link throws naming it.
  - headings get ids (slugs), so in-page links resolve; the first `# ` heading is dropped from the body (the page prints the title itself).
  - Mermaid: ported tests; `MERMAID_CONFIG` uses the tokens; on failure `data-mermaid="failed"` and the source stays readable.
- [ ] **Step 2–4:** Run, implement, run. CSS in `global.css` styles the five box kinds by the class Mermaid puts on each node (`.node.person`, `.internal`, `.external`, `.store`, `.queue`): card fill, 1.5px text-colour edge, 2px corners where the shape has corners; `external` dashed; `store` tinted with term 2; `queue` with term 4; `person` with term 1. Edge labels in Plex Sans on the page background.
- [ ] **Step 5:** The six fixture diagrams follow the learning repo's standard (`.claude/skills/architecture-diagrams/SKILL.md` on its `diagram-standards` branch): one per type, at most nine boxes, an invented sportsbook operator. Add a "Diagram" section to `/kit/` showing all six, each with its sentence before, `**Key:**` and `**In words:**`, and a line saying the operator is invented. **Playwright:** each of the six renders an `svg`; a `.node.external` has a dashed stroke; an invalid chart (route interception, as in the ported test) falls back to the source.
- [ ] **Step 6:** `pnpm verify`; commit.

### Task 14: Guide pages: article, series, part and the index

**Files:**
- Create: `components/ArticleView.tsx`, `SeriesCard.tsx`, `SeriesNav.tsx`; `app/guides/page.tsx`, `app/guides/[...slug]/page.tsx`; `lib/content/routes.ts`
- Test: one per file; `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `loadLibrary`, `neighbours`, `renderMarkdown`, `Kicker`, `Guide`, `Series`, `Library`.
- Produces:

```ts
export type Route = { kind: "series"; series: Library["series"][number] } | { kind: "guide"; guide: Guide };
export function routes(library: Library): { slug: string[]; route: Route }[];
export function resolve(library: Library, slug: string[]): Route | null;
export function kickerOf(guide: Guide, library: Library): string;   // "The Definitive Guide to Lucene · Part 3", or "Guide"
export function mistakeLink(guide: Guide): string;
export function metaLine(guide: Guide): string;  // "Michael Wright · 12 minute read · 4 figures to step through"
export function ArticleView(props: { guide: Guide; library: Library; root: string; heading?: "h1" | "h2" }): Promise<ReactElement>;
export function SeriesCard(props: { series: Library["series"][number] }): ReactElement;
export function SeriesNav(props: { previous: Guide | null; next: Guide | null }): ReactElement | null;
```

- [ ] **Step 1: Failing tests.**
  - `metaLine`: "1 minute read"; "1 figure to step through"; no figures part at all when there are none.
  - `SeriesCard` for a series with no parts says "In progress, first part coming" and links to `/guides/<slug>/`; with parts, "2 parts published · in progress".
  - `SeriesNav` returns `null` for a standalone guide; shows only "Next" on part 1, only "Previous" on the last part, each with the neighbour's title.
  - `ArticleView`: one `h1` (the title), the kicker, the meta line, the rendered body, the nav for a part, and at the foot a link "Spotted a mistake? Tell me." to `mistakeLink(guide)`: `https://github.com/wrightm/wrightm.github.io/issues/new?title=` followed by the encoded text `Mistake in: <title>`, with a title containing `&` and `#` encoded correctly.
  - `routes` for the real content gives `["lucene"]` only (until Task 17); `resolve(["nope"])` is `null`.
  - `/guides/` lists each series as a card, then standalone guides newest first, and shows no empty heading when a list is empty.
  - the series page for `lucene` has the title, the summary and "No part has been published yet."; for the fixture series it lists parts in order.
- [ ] **Step 2–4:** Run, implement, run. The route's `generateStaticParams` comes from `routes(loadLibrary())`; `dynamicParams = false`.
- [ ] **Step 5:** `/kit/` gets "Series card" (one empty, one with parts) and "Series navigation" sections, and a last section, "A part page", that renders `ArticleView` for the fixture's part 1 from `FIXTURES`. The kit page's own `h1` stays the only `h1`: `ArticleView` takes `heading?: "h1" | "h2"`. Add `/guides/` and `/guides/lucene/` to `EXPECTED`. **Playwright:** on `/kit/` the fixture part shows its kicker, a figure that steps, and a "Next" link; `/guides/lucene/` says no part has been published. **The look:** on the fixture part, the kicker is `12.5px`, weight `600`, upper case, in the accent; the text column is 720px and a figure 900px at 1280px; series cards sit two to a row at 1280px and one to a row on the phone.
- [ ] **Step 6:** `pnpm verify`; commit; push. Send Michael desktop and phone screenshots of the fixture part and of `/guides/` beside the mockup's article.

### Task 15: Homepage, about, share images and the feed

**Files:**
- Modify: `app/page.tsx`; create: `app/about/page.tsx`, `content/about.md`, `content/home.yaml`, `lib/content/home.ts`, `lib/og.ts`, `app/og/[...slug]/route.tsx`, `lib/feed.ts`, `app/feed.xml/route.ts`, `app/sitemap.ts`, `app/robots.ts`, `lib/structured-data.ts`
- Test: one per file

**Interfaces:**
- Consumes: `loadLibrary`, `Figure`, `SeriesCard`, `renderMarkdown`, `HOST`, `absolute`.
- Produces: `loadHome(root?): { headline: string; lead: string }`; `ogImagePath(guide: Guide): string` (`/og/<path>/image.png`); `OgCard({ title, kicker })`; `atomFeed(library: Library, updated: string): string`; `firstFigure(guide: Guide): { id: string; alt: string } | null`; `pageMetadata(guide: Guide): Metadata`; `articleJsonLd(guide: Guide, library: Library): string`.

- [ ] **Step 1: Failing tests.**
  - Homepage sections in this order: him, "Latest guide", "Popular", "Series"; no heading containing "path". The headline and lead are the mockup's placeholder wording, read from `content/home.yaml`: "Physicist turned engineer. I take hard systems apart and show how they work." and "Senior Staff Software Engineer in Los Angeles. I used to search for the Higgs boson at CERN. Now I build search, and write guides you can step through."
  - With no guide published, "Latest guide" is not rendered; with the fixture library it shows the newest guide's kicker, title, its first figure with the link text "Read the guide →" (or "Read the part →" for a part), and no figure when the guide has none.
  - "Popular" is not rendered while `popular` is empty; its heading is "Popular on LinkedIn" otherwise.
  - "Series" shows Lucene as "In progress, first part coming" and nothing about OpenSearch.
  - `/about/` renders `content/about.md` (placeholder: the same two sentences, marked in the file as placeholder wording for Michael to replace).
  - Feed (Review Focus 5): for a guide titled `Tom & "Jerry" <b>`, `atomFeed` contains `Tom &amp; &quot;Jerry&quot; &lt;b&gt;` and parses as XML (jsdom `DOMParser`, no `parsererror`); entries are newest first; `updated` is the newest guide's date, or the argument when there are none; every `id` and `link` is absolute under `HOST`. `pageMetadata(guide).title` is the raw title, unescaped, so the framework escapes it once.
  - Share image: `generateStaticParams` gives one entry per guide; the card uses `TOKENS.bg`, `TOKENS.text` and `TOKENS.accent` and Newsreader loaded from the font package's `.woff` file (not `.woff2`).
  - Every page has `<link rel="canonical">` with its own absolute address under `HOST`, with the trailing slash. `/kit/` and the 404 have none.
  - `/sitemap.xml` (`app/sitemap.ts`) lists `/`, `/guides/`, `/about/`, every series page and every guide, each absolute, with a guide's `lastModified` its date; it does not list `/kit/`. `/robots.txt` (`app/robots.ts`) allows everything, disallows `/kit/`, and names the sitemap.
  - Each guide page carries one `<script type="application/ld+json">` that parses as JSON with `@type: "Article"`, `headline`, `datePublished`, `author.name: "Michael Wright"`, `mainEntityOfPage` equal to the canonical address and `image` the share image; a title containing `</script>` cannot close the tag (`<` is written as `\u003c`). A part also names its series in `isPartOf`.
  - Each guide page's metadata carries `og:image` with an absolute address and a `link rel="alternate" type="application/atom+xml"` to `/feed.xml`.
- [ ] **Step 2–4:** Run, implement, run. Add `/about/` to `EXPECTED`.
- [ ] **Step 5:** `pnpm verify`; commit.

### Task 16: Kit complete and accessibility sweep: then Michael's checkpoint

**Files:**
- Modify: `app/kit/page.tsx`, `lib/kit.test.ts`, `e2e/pages.spec.ts`, `e2e/smoke.spec.ts`

- [ ] **Step 1: Failing tests.**
  - `/kit/` has a section for every entry of `KIT_PARTS`, in order, and six diagrams; it carries `robots: noindex` and is in no navigation or feed.
  - **Every page at 360 × 740** (Review Focus 1), in `e2e/pages.spec.ts`: `document.documentElement.scrollWidth <= window.innerWidth`; every `[data-figure] svg` is no wider than its figure; a `pre` wider than the column scrolls inside itself.
  - Keyboard: on `/kit/`, Tab reaches Back, Next and "Show code" of each figure in order, each with a visible focus outline; nothing is focusable inside the dots.
  - **Page weight**, in `e2e/pages.spec.ts`, `chromium` project only: the bytes transferred to load each page (the sum of every response's encoded body size, before any press) are at most `BUDGET_KB[page] ?? BUDGET_KB.default`. The numbers are Michael's: see Step 5.
  - Announcing: after Next, the caption's `aria-live` paragraph's text has changed and starts "Step 2 of".
- [ ] **Step 2–4:** Run, implement, run.
- [ ] **Step 5: Set the budget.** Measure every built page and give Michael the table (page, total, and the three largest responses). Propose a default of the largest ordinary page plus 15%, and a separate figure for `/kit/`, which carries two figures including the 1.16 MB `high-bits` trace. He sets the numbers. If a figure's data is most of a page, say so and offer loading it on the first press as an option for the backlog; do not build that here.
- [ ] **Step 6:** `pnpm verify`; commit; push.
- [ ] **Step 7: CHECKPOINT. Stop here.** Run `pnpm build && pnpm serve` and give Michael the address of `/kit/`. Ask him to approve, on the two hash table figures: focus in the accent; a new node in green (term 3); the hash pipeline in blue (term 2); the heat bands in teal (term 6); the double ring on a focused grid cell. Send the desktop and phone screenshots of the whole of `/kit/`. Ask him to make one pass with VoiceOver on the `put` figure (Safari: reach the figure, press Next twice, turn on "Show code") and say whether what is read makes sense; no tool can check that. Report the real `pnpm verify` numbers, the CI results, and every exclusion and disable with its file and reason. Change what he asks test-first (`palette.test.ts`), rerun `pnpm stills` and `pnpm verify`, and show him again. **Task 17 does not start until he says the colours are approved.**

### Task 17: The hash map article

**Files:**
- Create: `content/guides/hash-map/index.md` (copied by hand from `LEARN/data-structures/src/main/java/learn/ds/hashmap/README.md`)
- Modify: `e2e/pages.spec.ts` (`EXPECTED` gains `/guides/hash-map/`), `e2e/smoke.spec.ts`, `lib/content/guides.test.ts`

- [ ] **Step 1: Failing tests.** The real library has one standalone guide, `hash-map`, with 3 figures, dated 2026-11-18; the homepage's "Latest guide" shows it with the `put` figure. **Playwright:** `/guides/hash-map/` has three figures with 13, 43 and 32 steps (`data-steps`); the Mermaid diagram renders; `/guides/hash-map/#resize-17` opens `resize` at step 17 and leaves `put` at step 1; every link to `github.com/wrightm/dsa-and-system-design-patterns` on the page is under `/blob/<commit>/` or `/tree/<commit>/`, where `<commit>` is the one in `provenance.json`, so each link shows the code as it was when the figures were recorded. A unit test fails when a guide's `source` names a different commit from its `provenance.json`, or a branch name.
- [ ] **Step 2:** Copy the article. Changes, and only these: front matter becomes `title`, `summary`, `date: 2026-11-18`, `tags` (drop `status`, `series: 1`, `prerequisites`); nothing in the body is reworded. Relative links (the Java files, tests, `topics/data-structures.md`, the challenge READMEs on the "Seen in" line) are left as written and resolved by `renderMarkdown`'s `github` option, set for this guide to `https://github.com/wrightm/dsa-and-system-design-patterns/blob/<commit>/data-structures/src/main/java/learn/ds/hashmap/` (the commit in `provenance.json`) through a `source:` key in front matter. Add `source?: string` (an `https://github.com/<owner>/<repo>/blob/<40-character commit>/` address ending in `/`) to `FrontMatter` test-first.
- [ ] **Step 3:** Check each of those links at that commit by hand (`gh api 'repos/wrightm/dsa-and-system-design-patterns/contents/<path>?ref=<commit>'`), and list any that fail for Michael rather than editing the prose.
- [ ] **Step 4: Show the copy is unchanged.** Copy from the commit in `provenance.json`. Give Michael the output of `diff <(git -C <learning repo> show <commit>:data-structures/src/main/java/learn/ds/hashmap/README.md) content/guides/hash-map/index.md`. It must show front matter lines only; any other line is a mistake to undo, not to explain.
- [ ] **Step 5:** `pnpm stills` (expect three "unchanged"), `pnpm verify`; commit; push. Budget: the page is inside the figure Michael set in Task 16, or he is told the number and decides.
- [ ] **Step 6: Two reads before it is called ready** (the method written up in Task 19). *Fresh reader:* a subagent with no context is given only the built page's text and asked (a) what it could not follow, quoting the sentence, and (b) to answer five questions the article should have taught, written beforehand from the article's own headings. *Captions only:* for each of the three figures, the captions alone, in order, are read by a second fresh subagent, which says where it lost the thread. Give Michael both reports as they came back. The prose is his and was copied unchanged: nothing is reworded here; what he wants changed is changed in the learning repo and copied again.

### Task 18: Video from the same trace

**Files:**
- Create (port): `remotion/index.ts`, `Root.tsx`, `TraceVideo.tsx`, `interpolate.ts`, `scripts/render-video.ts`, `scripts/run/render-video.ts`; Test (port): the four test files

**Interfaces:**
- Consumes: `NOTEBOOK`, `TOKENS`, `FONT`, `HOST`, `loadTrace`, `HashTableDrawing`.
- Produces: script `video`: `pnpm video <figure id> <output.mp4>`, for example `pnpm video hash-map/put /tmp/put.mp4`.

- [ ] **Step 1:** Copy. Failing tests for what changes: cards use `TOKENS.bg`, the serif stack for the title and caption and the accent for the step label; the end card shows `wrightm.github.io/guides/<path>/`; the script reads the trace with `loadTrace(id)` and rejects an id that fails `FIGURE_ID` with the usage line. Fonts are loaded in the composition from the font packages with `@remotion/fonts`' `loadFont` (pin its version to Remotion's, 4.0.545), so the video does not fall back to a system font.
- [ ] **Step 2–4:** Run, implement, run. Then render one video by hand, `pnpm video hash-map/put <scratch>/put.mp4`, and look at three frames (title, a middle step, end card). The video is not committed and not posted.
- [ ] **Step 5:** `pnpm verify`; commit. Report the two carried-over exclusions for `remotion/index.ts`.

### Task 18A: Outside links, checked weekly

**Files:** Create: `lib/outside-links.ts`, `scripts/check-outside-links.ts`, `scripts/run/check-outside-links.ts`, `.github/workflows/links.yml`; Test: `lib/outside-links.test.ts`, `scripts/check-outside-links.test.ts`

**Interfaces:**
- Produces: `outsideLinks(outDir: string): { url: string; pages: string[] }[]` (every `http(s)` link in the built pages whose origin is not `HOST`, each once, with the pages that carry it); `main(deps: { outDir: string; fetch: typeof fetch; log; error }): Promise<number>`; script `links:outside`.

- [ ] **Step 1: Failing tests.** `outsideLinks` over a temp folder of HTML finds outside links, skips same-site, `mailto:` and fragment links, and merges duplicates. `main` with a fake `fetch`: 200 passes; 404 and a thrown network error fail, naming the link and its pages; a 429 or 5xx is tried three times before failing; `HEAD` refused with 405 falls back to `GET`; LinkedIn addresses are listed as "not checked" (it refuses automated requests) and do not fail; the exit code is 1 when any link failed. No request carries anything but a generic user agent.
- [ ] **Step 2–4:** Run, implement, run. `links.yml`: `on: schedule` weekly and `workflow_dispatch`; builds, then runs `pnpm links:outside`; actions pinned as in `site.yml` (the pin test already covers it). A failed run emails Michael; it opens no issue and changes nothing. A schedule only runs on the default branch, so it starts working after the launch runbook's step 4; run it once by hand locally now and report the result.
- [ ] **Step 5:** `pnpm verify`; commit; push.

### Task 19: The guides: README, CONTRIBUTING, CLAUDE.md

**Files:** Create: `README.md`, `CONTRIBUTING.md`; modify: `CLAUDE.md`; test: `docs.test.ts`

- [ ] **Step 1: Failing test** `docs.test.ts`: every `pnpm <script>` named in the three guides is a script in `package.json`; the steps of `pnpm verify` listed in `CLAUDE.md` and `CONTRIBUTING.md` equal the script's steps in order; every backticked repo path in the guides exists; the Node and pnpm versions named match `package.json`.
- [ ] **Step 2:** Write `README.md` (what the site is, how to run it, the page list, where content lives, how figures work in one paragraph, the gates) and `CONTRIBUTING.md` (adding a guide by hand; adding a figure to a guide; `pnpm stills`; `pnpm video`; the kit; the backlog rules; how a pull request is checked; and "Before a guide is published": the fresh-reader review and the captions-only read, as run in Task 17 Step 6, with the exact brief given to each fresh agent, and the rule that the reports go to Michael and the agent rewrites nothing). Reread `CLAUDE.md` against the code as built and correct anything that drifted.
- [ ] **Step 3:** `pnpm verify`; commit.

### Task 20: The figures skill (last)

**Files:** Create: `.claude/skills/figures/SKILL.md`

- [ ] **Step 1:** Use `superpowers:writing-skills`. The skill holds: the spec's library table, word for word, and the rule under it; the steps to add a new drawing to the frame as the code now stands (add the trace type to the union in `lib/trace/types.ts` and its checks to `validateTrace`; write the drawing as a React and SVG component taking a palette; add its entry to `FIGURES` with `prepare`, `Player` and `drawing`; show it on `/kit/`; run `pnpm stills`; add its Playwright test); the steps to add a library (check its current version and fit, add it to `ALLOWED` in `figure-libraries.test.ts` in a change Michael reviews, load it only on pages that use it); and a checklist (recorded state only, nothing moves until pressed, reduced motion cuts, keyboard, the captions alone, read in order, explain the figure, still committed, kit updated, gates at 100).
- [ ] **Step 2: Try it on a fresh agent.** Dispatch a subagent with no other context, in a throwaway worktree, with the task: "Using the figures skill, add a drawing for a trace of kind `counter` whose state is `{ value: number }`, shown as the number in a box." Pass: it follows the steps in order without asking where things are, adds no library, and `pnpm verify` passes in the worktree. Fix the skill where it stumbled and try again with another fresh agent. Discard the worktree.
- [ ] **Step 3:** `pnpm verify`; commit. Report to Michael what the trial found and what was changed.

---

## Launch runbook (not a build task; each step only when Michael asks or approves it)

The build is finished after Task 20 with everything on `site-build` and the draft pull request green. These steps are his to make or approve one at a time, in this order. None is taken on a general go-ahead.

1. Mark the pull request ready for review, and run `/code-review` on it if he wants one.
2. Write down the way back before anything changes: the old site is the `master` branch, served by Pages' "Deploy from a branch" setting. To go back, set the Pages source to that again. `master` is not deleted until step 8, and not before the new site has been live and checked.
3. Settle the four items under the spec's "Open before launch": his homepage and bio wording (`content/home.yaml`, `content/about.md`, the Lucene summary in `content/series.yaml`); his employer's policy on outside writing; pull request 29 merged in the learning repo; the hash map article being public at two addresses until the pipeline project.
4. Set the default branch to `main`. Check that Issues are turned on for the repo, since each guide's "Spotted a mistake?" link opens one.
5. Set the Pages source to GitHub Actions. From this step a merge to `main` replaces the live site.
   The `github-pages` environment must allow `main` to deploy (done 2026-12-23: it now allows `main` and `master`; remove `master` when the old site is retired).
6. Merge the pull request when he asks. Watch `deploy` and `smoke-live`; report their results. If `smoke-live` fails, tell him at once with the failing test and offer the way back from step 2; he decides.
7. Add branch protection on `main` with required checks `site build` and `mutation`.
8. Delete `master`, `gh-pages` and `dev` when he says so, each named and confirmed.

## Self-review record

- **Spec coverage:** added on 2026-12-19 at Michael's request, beyond the spec: links pinned to the recorded commit (17), canonical address, sitemap and article data (15), page-weight budget (16), mistake link (14), weekly outside-link check (18A), spelling check (12), fresh-reader and captions-only reads (17, 19). Pages (Tasks 2, 4, 14, 15, 17), look (3), parts and kit (4, 8, 9, 13, 14, 16), player and addresses (6, 9, 10), hash table colours and checkpoint (7, 16), stills (11), video (18), content and series (12, 15), diagrams tier one (13), library rule, check and skill (2, 20), gates and CI (2, 16), accessibility and phone (9, 16), repo files (1, 2, 19), backlog (1), launch conditions (runbook). Not in this build, by the spec: everything in `docs/backlog.md`.
- **Left open on purpose:** his own wording (placeholders named in Tasks 12 and 15).
