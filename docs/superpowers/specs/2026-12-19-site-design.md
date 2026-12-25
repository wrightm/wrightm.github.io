# The new wrightm.github.io: site design

Date: 2026-12-19. Status: approved by Michael on 2026-12-19. Next: the build plan.

This is the first of four projects. The other three are designed separately, later, and are out of scope here:

1. **The site** (this document): the app, the look, the pages, the figure player.
2. **The pipeline:** how a finished article and its traces get from the learning repo to the site, and the retirement of the learning repo's own public site.
3. **The Lucene guide:** its parts, order and publishing rate.
4. **LinkedIn:** turning each part into a post and a video.

Two repos are involved:

- **The site repo:** `wrightm/wrightm.github.io`, cloned at `/Users/michaelwright/projects/wrightm.github.io`. It serves `https://wrightm.github.io/`.
- **The learning repo:** `wrightm/dsa-and-system-design-patterns`, cloned at `/Users/michaelwright/dsa-and-system-design-patterns`. Its `site/` folder is the existing site, about 8,000 lines with tests.

Lines marked **(Claude's call)** were decided by Claude, not by Michael. He can overturn any of them when reading this.

## Intent

Michael wants `wrightm.github.io` deleted and rebuilt as his main site: a homepage about him, and a blog of in-depth guides that teach by letting the reader step through how things work. He uses the guides to teach himself and others.

The reader is a peer or a hiring leader. They arrive from a LinkedIn post, give the page a few seconds, and should leave thinking "this person goes deep and can explain it". So the homepage leads with Michael, and a live figure from a guide is the evidence.

The site will run for years across data structures, algorithms, architecture, coding problems, distributed systems, machine learning and AI. The first series is "The Definitive Guide to Lucene", which includes his sportsbook search project. An OpenSearch guide probably follows.

## Goals

- A homepage that says who Michael is, shows one figure the visitor can step through, and offers one obvious next click.
- An article page in the "Lab notebook" look that Michael approved without changes.
- One figure player that every guide uses, fed only by traces recorded from real code.
- The same component draws the figure on the page, its still image, and its video.
- The same test gates the learning repo's site has, from the first commit.
- The hash map article published on the new site, so it does not launch empty. **(Claude's call)**

## Non-goals for this project

- The pipeline from the learning repo. For this project the hash map article and its three traces are copied across by hand, once, and the site renders its own stills from them.
- Retiring or changing `site/` in the learning repo, and redirecting its old address. That belongs to the pipeline project.
- Writing any Lucene guide part, or any new renderer beyond the hash table.
- Final homepage and bio wording. Michael said the content changes later; the build uses the mockup's wording as a placeholder.
- LinkedIn posts.
- 3D figures, maths figures, steppable architecture diagrams, a scenario chooser, a full-screen focus mode, site search, analytics, a dark theme. All **(Claude's call)** to leave out of the first build; the design leaves room for each.

## Anti-goals

These would make the site a failure even if it works.

- **A figure that shows something the code did not do.** No hand-drawn animation, no hand-edited trace or still. A diagram drawn by hand says it was drawn by hand.
- **Anything of a real sportsbook operator.** The sportsbook project uses an invented operator. No real operator's names, data, systems, markets or odds appear anywhere, and the site says the operator is invented wherever the project appears.
- **Loud or busy pages.** Nothing moves until the reader presses something.
- **Publishing without Michael.** Merging to `main` deploys the live site, so nothing merges until he asks. Nothing is posted outside GitHub without his approval of the exact text.
- **Lower test gates** than the learning repo's site.

## Constraints

- **Hosting:** GitHub Pages, as a static export, served from the root of `wrightm.github.io` with no base path.
- **Stack:** Next.js static export, React, MDX, Tailwind, Motion for movement, Remotion for video, pnpm, exact dependency versions with a committed lockfile. Use the versions in the learning repo's `site/package.json` unless a newer one is needed.
- **Fonts:** Newsreader, IBM Plex Sans and IBM Plex Mono, served from the site itself. The page makes no request to a third party. **(Claude's call)**
- **Language:** plain English, British spelling, standard Markdown, Mermaid for diagrams, no GitHub-only alert syntax.
- **Accessibility:** every control works from the keyboard, the step caption is announced to screen readers, text meets WCAG AA contrast, and a reader who prefers reduced motion gets cuts in place of movement. **(Claude's call)** If a mockup colour fails AA, the builder tells Michael with the nearest passing value and does not change it silently.
- **Small screens:** the page must read well on a phone. Figures stack their columns, and margin notes move into the text.

## Approaches

### The structure, chosen on 2026-12-17

| | Approach | Trade-off |
|---|---|---|
| A | **One site in the new repo; the learning repo feeds it.** | One player and one design system. The cost is a real move of code between repos. |
| B | Two sites: leave `site/` as it is and build the blog fresh. | Least disruption, but two players to keep in step, and a draft never looks like the published page. |
| C | A fresh stack on Astro. | Lighter pages, but it throws away tested code, and the figures and videos need React anyway. |

Michael picked A.

### How the code gets there, chosen on 2026-12-19

| | Approach | Trade-off |
|---|---|---|
| 1 | Move `site/` across whole, then reskin it. | Fastest to a working site. But its layout is Fumadocs UI, a documentation theme, and the Lab notebook page is not a docs page. |
| 2 | **A fresh app in the new repo; bring over the tested animation core.** | The look is built for the design from the start and the animation code is reused. More work up front. |
| 3 | A shared package that both sites depend on. | The learning repo keeps its site, but it is two sites again with a package to version. |

Michael picked 2.

## What gets built

### The repo

- The old site is a create-react-app build with nothing worth keeping. A new `main` branch replaces its contents; the old history stays. **(Claude's call)**
- Changing the default branch to `main`, pointing GitHub Pages at GitHub Actions, protecting `main`, and deleting the old `dev`, `master` and `gh-pages` branches are repo settings. Michael makes them, or approves each one when the plan reaches it.
- Add `.superpowers/` to `.gitignore`.
- The repo gets its own `README.md`, `CONTRIBUTING.md` and `CLAUDE.md`. `CLAUDE.md` carries the rules that apply there: the anti-goals above, British spelling, a line pointing at the diagram standard, and the two sets of rules under "Rules, skills and checks for agents" below.

### Pages

| Address | Page |
|---|---|
| `/` | Homepage |
| `/guides/` | Every series and every standalone article |
| `/guides/<series>/` | One series: its parts in order |
| `/guides/<series>/<part>/` | An article that is part of a series |
| `/guides/<article>/` | A standalone article |
| `/about/` | The longer bio |
| `/kit/` | Every design part on one page, for checking the look |
| a 404 page | |

The addresses are **(Claude's call)**. A series is the main unit of navigation. An article may also stand alone: the hash map article does.

No series has a part at launch, so the part page, its kicker and its previous and next links have no real content yet. They are still built in this project, tested with fixture content that is never published, and shown on `/kit/`. **(Claude's call)**

There is also an Atom feed, and a share image for each article so a link posted on LinkedIn shows a proper card. Both **(Claude's call)**.

### The homepage, in order

Michael decided the order and the "popular" behaviour.

1. **Header:** his name, then Guides, About, GitHub, LinkedIn.
2. **Him:** one headline and two sentences.
3. **Latest guide:** the newest published article, with one of its figures live, and a link to read it.
4. **Popular:** three or four links he picks by hand, kept in one small file. The heading is "Popular on LinkedIn" only for pieces that earned it. The section is hidden while the file is empty, which it is at launch.
5. **Series:** each declared series with how many parts are published. At launch Michael chose to announce the Lucene guide only: it is declared with no parts and shown as "in progress, first part coming", here and on `/guides/`. OpenSearch is not mentioned until he adds it. Series are declared in one small file, so a series can exist before its first part, and its page at `/guides/<series>/` is built and says no part is published yet.

Michael removed the mockup's sixth section, "The path" (the career timeline). It is not built. His career belongs on `/about/`, in wording he supplies.

```
┌────────────────────────────────────────────────────────────┐
│ Michael Wright             Guides  About  GitHub  LinkedIn │
├────────────────────────────────────────────────────────────┤
│  Physicist turned engineer. I take hard systems apart      │
│  and show how they work.                                   │
│                                                            │
│  LATEST · <series or article>                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  [ live figure ]                                     │  │
│  │  Back    ● ● ● ○ ○ ○ ○    Next       Read the part → │  │
│  └──────────────────────────────────────────────────────┘  │
│  POPULAR (hidden until the list has an entry)              │
│  SERIES                                                    │
└────────────────────────────────────────────────────────────┘
```

### The article page

- A kicker (series and part number), the title, and a line with the author, reading time and number of figures.
- One reading column about 720px wide. Figures run wider, to about 900px.
- Margin notes sit to the right of the column on a wide screen and inside the text on a narrow one.
- Coloured terms: a thing has one colour in the sentence, the figure and the code.
- Code blocks, tables and Mermaid diagrams.
- At the foot of a series part: the previous and next parts.

### The look

The reference is theme C in `2026-12-19-site-design/mockup-directions.html`, beside this document. Open it in a browser and press "C · Lab notebook". Michael approved the style as shown, and later removed one section of the homepage, "The path", which is in the mockup but is not built. Its values:

| Token | Value |
|---|---|
| Page background | `#f6f8f8` |
| Card and figure background | `#fdfefe` |
| Text | `#14201f`; softer `#33403f`; muted `#667574` |
| Rules and borders | `#d5dedd` |
| Accent (links, kickers, the main button) | `#c8401e` |
| Code background | `#edf2f1` |
| Headings | Newsreader, weight 500 for the largest, tracking -0.015em, page title 52px |
| Body | IBM Plex Sans, 17.5px, line height 1.68 |
| Labels and controls | IBM Plex Sans |
| Code | IBM Plex Mono |
| Captions under figures | Newsreader, 17.5px |
| Corners | 2px everywhere |
| Figure frame | 1.5px solid `#14201f`, with a hard shadow 5px right and 5px down in `#d5dedd` |
| Figure stage | a graph-paper grid of 22px squares in `#e7eeed` |
| Term colours 1 to 6 (text on tint) | `#b3461b` on `#f7e3d8`; `#22577a` on `#dde9f1`; `#3b7a57` on `#e0efe6`; `#6d4c8f` on `#ebe3f2`; `#8f2d56` on `#f4dfe8`; `#16696d` on `#d9eeee` |

These are defined once as named values. The parts built on them are: header, kicker, figure frame, step caption, coloured term, margin note, code block, source excerpt, series card, series navigation, diagram. `/kit/` shows each one.

### The figure player

What exists in the learning repo: a trace is a list of steps, and each step carries a caption, the state to draw, and the file and line of Java that ran. `Player` is the frame; `HashTableSvg` draws one kind of structure; a reducer holds the step logic; `stills` and Remotion render the same drawing to an image and a video.

What the new site has:

- **One frame, many drawings.** The frame owns the controls and the caption. A trace names its `kind`, and a registry maps each kind to the drawing for it. The hash table is the only drawing in this project. The trace type becomes a union over `kind` so a second drawing can be added without touching the frame.
- **Controls as in the mockup:** Back, Next, a row of step dots, the left and right arrow keys, and the caption with its step number. There is no Play button on the page: nothing moves unless the reader presses. **(Claude's call;** the existing player has Play and speed, which stay available to the video.**)**
- **The code, in step:** a "Show code" switch, off when the page loads, displays the existing source excerpt: the current step's line marked, with three lines either side, as `SourceExcerpt` does today. It is not the whole method. The excerpt appears only inside the player; an excerpt an author places in the prose is not part of this project. **(Claude's call)**
- **A link to a step:** each step of each figure has its own address, so a post can open an article at an exact moment. The form of the address is the builder's.
- **A still underneath:** with JavaScript off, the figure shows its still image and its captions as a list.
- **Movement:** short, and only after a press. Cuts when the reader prefers reduced motion.

**The hash table in the new look. (Claude's calls)**

- The mockup's figure is an inverted index, not the hash table, so Michael has not seen the hash table in the Lab notebook look. Its drawing has colours of its own today (a focus colour, a "new" colour and a five-step heat ramp). The builder maps them onto the tokens: the accent for the focus, the term colours for the rest.
- That mapping is shown to Michael on `/kit/` and he approves it before the hash map article is built on it. The plan has a checkpoint for this.
- The three traces are copied unchanged. The stills are not copied: the site makes its own with its own `pnpm stills`, so they match what the site draws. They will differ from the learning repo's stills, which stay as they are.
- The still and the video take the Lab notebook look too.

**Coloured terms and margin notes. (Claude's call)** The hash map article uses neither. In this project both are built as parts and shown on `/kit/`, and the hash table drawing and the code blocks do not have to honour term colours. How an author writes them in Markdown, and whether a trace carries a term's colour, is designed with the Lucene guide, the first article to need them.

Left for later, and the frame must not rule them out: a chooser between two or three recorded scenarios, a full-screen focus mode, a 3D drawing, a maths drawing, and a steppable architecture diagram.

### What moves from the learning repo

Port these from `site/` with their tests, restyled to the tokens above:

- `components/Player.tsx`, `lib/player/reducer.ts`
- `lib/trace/` (types and validation)
- `lib/render/hash-table/` and `components/HashTablePlayer.tsx`
- `components/Animation.tsx` and `lib/remark-animations.ts`
- `lib/render/stills.tsx`, `scripts/render-stills.ts`
- `remotion/` and `scripts/render-video.ts`
- `components/Mermaid.tsx`
- `components/SourceExcerpt.tsx`
- `lib/og.ts` and the share image route
- `test-gates.test.ts`, the Stryker and Vitest configuration, `e2e/pages.spec.ts`

Do not port: Fumadocs UI and its layouts, the search dialog, the catalogue pages, and `lib/content/collect.ts` with its link rewriting, which exist to gather articles out of the learning repo's modules.

Content in the new repo lives in the repo itself: articles as Markdown under a content folder, each with its traces and stills beside it. The front matter keeps `title`, `summary`, `date`, `tags`, and gains the series and the part number. **(Claude's call)**

The hash map article and its three traces (`put`, `resize`, `high-bits`) are copied in by hand as the first content. Its links into the learning repo's other pages are pointed at GitHub. The source excerpts need the Java lines they quote, so those files are copied too.

Whether to keep `fumadocs-mdx` and `fumadocs-core` for reading Markdown, without the UI package, is the builder's choice. Articles must stay plain `.md` where `<` and `{` in prose are text.

### Diagrams

Architecture diagrams follow the standard in the learning repo: `.claude/skills/architecture-diagrams/SKILL.md`, checked by `scripts/check-diagrams.py`. It arrives with pull request 29 there, which is not merged at the time of writing. In short:

- **Six kinds, one per diagram, named in the title:** the four C4 levels (Context, Containers, Components, Code), plus Sequence and States.
- **Every box** has one of five kinds (person, internal, external, store, queue), each with its own shape, and says what it is and what it runs on.
- **Every arrow** has a label: a verb and what travels.
- **Nine boxes at most.**
- **Around it:** a sentence before saying what to look for, then a `**Key:**` and an `**In words:**` text version after.
- **Honest labelling:** the key ends by saying what the diagram was drawn from. Only a figure replayed from a recorded trace may claim to show what the code did.
- **A house subset of Mermaid**, which is all the check reads.

There are two tiers:

- **Tier one, in this project:** Mermaid, drawn by the ported component and restyled to the Lab notebook look. The standard allows no styling inside the diagram beyond the dashed border of an external box, so the site styles the five kinds itself, from the class each box carries. `/kit/` shows one diagram of each type.
- **Tier two, later:** a steppable diagram inside the figure frame, replayed from a trace recorded by the running system, where the reader follows one request hop by hop. Not built now. It is the reason the frame takes any kind of drawing.

Diagrams are checked in the learning repo, where articles are drafted. The site repo does not run the check in this project. **(Claude's call)**

### Library reference: which to use when

Michael asked for this to be kept for reference as guides are built. It also becomes a rule, a check and a skill in the site repo: see "Rules, skills and checks for agents". Only Motion is installed in this project. Each of the others is added when the first figure needs it, after checking its current version and fit.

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

### Tests and checks

The same gates as the learning repo's site, from the first commit:

- Tests are written first.
- Unit coverage is 100% of statements, branches, functions and lines, measured over every source file whether or not a test imports it.
- The mutation score is 100, with every mutant run in CI.
- Every built page has a smoke test, found from the build output. Every interactive feature has a Playwright test of its own.
- Committed stills must match what the code draws now.
- An exclusion or disable carries its reason where it is made, and Michael is told of each one, with the file and the reason.
- Test output is clean: no warnings and no stray logging.
- One command, `pnpm verify`, runs all of it in order and stops at the first failure.

CI runs the same on every pull request. Merging to `main` deploys to GitHub Pages, and a job then runs the smoke tests against the live site. Actions are pinned to commit hashes, and Dependabot keeps them and the packages current.

## Rules, skills and checks for agents

Michael asked whether the library reference, and the way a change is verified, should each be a rule, a skill or both. The pattern is the one used for the diagram standard: a rule so every session knows, a skill where there is a method to follow, and a check so it holds when an agent ignores the other two. All of this section is **(Claude's call)**.

**Which library to use when**

- **Rule, in this build:** a short "Figures" section in the site repo's `CLAUDE.md`. A figure is React and SVG by default. A library may work out positions; it may not run the algorithm or bring its own look. No figure library is added without following the figures skill.
- **Check, in this build:** a test in the site's gates fails when `package.json` gains a figure or diagram library that is not on the allowed list, and names the list. React Flow and Cytoscape are on the refused list with their reasons. Adding to the allowed list is a deliberate edit Michael sees in review.
- **Skill, as the last task of this build:** `.claude/skills/figures/SKILL.md` in the site repo. It holds the table above, the steps for adding a new drawing to the frame, and a checklist. It is written last because it describes the player, and it is tried on a fresh agent before it is called done.

**Verifying a change**

- **Rule, in this build:** a "Testing the site" section in the site repo's `CLAUDE.md`, carried over from the learning repo's: test first, the gates, exclusions only with a reason and with Michael told, and reporting the real numbers from `pnpm verify`.
- **Check, in this build:** `pnpm verify`, the same steps in CI as required checks, and `test-gates.test.ts`, which fails on a source file the coverage or mutation globs miss.
- **No skill for now.** The method is one command, and the rule and the gates already hold it. A skill would earn its place only if agents keep getting one hard part wrong, such as killing a surviving mutant without loosening anything. That is recorded in the backlog with that trigger.

## Left to the builder

- The folder layout of the app and the names of files.
- How Markdown is read and how fonts are packaged.
- The form of a step's address.
- How the Mermaid theme is applied.
- The order of the work, provided the gates hold from the first commit and the live site is not replaced until Michael asks.

## Deferred work, and where it is kept

Everything this design leaves out is kept in one file in the site repo, `docs/backlog.md`. The build plan's first task creates it from the table below, so nothing deferred lives only in this document or in a conversation.

Rules for the file:

- Each entry says what the item is, why it was deferred, what would trigger it, and which project owns it.
- An item is removed only when it is built or when Michael drops it. A dropped item moves to a "Decided against" list with the reason, so it is not proposed again.
- Anything deferred during the build is added in the same pull request that defers it.
- When a later project is designed (the pipeline, the Lucene guide, LinkedIn), its design starts by reading its entries here.

| Item | Why deferred | Trigger | Owner |
|---|---|---|---|
| The pipeline from the learning repo, with a local preview of drafts | Its own design | After this site is built | Pipeline |
| Retire the learning repo's `site/` and redirect its old address | Depends on the pipeline | With the pipeline | Pipeline |
| The hash map article public at two addresses | Needs the redirect | With the pipeline | Pipeline |
| A one-line diagram rule in the site repo, and whether the diagram check runs there | Articles are drafted and checked in the learning repo for now | When articles are first edited in the site repo | Pipeline |
| The Lucene guide plan: parts, order, publishing rate | Its own design | After the pipeline | Lucene guide |
| How an author writes coloured terms and margin notes, and whether a trace carries a term's colour | No article uses them yet | The first Lucene part | Lucene guide |
| Figures of Michael's simplified build beside figures of real Lucene, each labelled | Depends on the guide plan | The guide plan | Lucene guide |
| New drawings: postings list, skip list, segment merge, scoring breakdown | No article needs them yet | Each when its part is written | Lucene guide |
| A shared kit of shapes for drawings | Not worth extracting from one drawing | The second drawing | Lucene guide |
| A source excerpt placed in the prose, quoting a library at a pinned tag | A new feature, not a port | The first part that quotes Lucene source | Lucene guide |
| Announcing the OpenSearch guide | Michael chose to announce Lucene only | When Michael says | Michael |
| LinkedIn posts and videos from each part | Its own design | After the guide plan | LinkedIn |
| A Play button and speed control on the page | The mockup has none; nothing moves unless pressed | If stepping through a long figure by hand proves tedious (`resize` has 43 steps) | Figures |
| A chooser between recorded scenarios | One scenario per figure is enough for the hash map | The first figure with two runs worth comparing | Figures |
| Full-screen focus mode | Not needed to launch | When a figure is too dense for the column | Figures |
| 3D drawings with Three.js, starting with a throwaway HNSW spike | Only earns its place for vectors and graphs | The vector search part, or Michael asking for the spike | Figures |
| Maths drawings with Mafs | No maths figure yet | The BM25 part | Figures |
| Steppable architecture diagrams replayed from a recorded trace (tier two) | Needs a running system to record | The sportsbook project's first walkthrough | Figures |
| Typing your own input into a figure | A browser cannot run the Java | Its own design, later | Figures |
| A "verifying a change" skill | The rule and the gates cover it | If agents repeatedly get a hard part wrong, such as killing a surviving mutant | Site |
| A decorative ATLAS collision display on the homepage | Decoration, not recorded from code; needs its own decision | When Michael raises it | Michael |
| Site search | Too few articles to need it | About ten articles | Site |
| Visit counts or analytics | A new moving part | When Michael wants "popular" measured | Site |
| A dark theme | The approved look is light | When Michael asks | Site |

## Open before launch

These do not block the build. They block going live.

- Michael's own homepage and bio wording, replacing the placeholder.
- Michael checking his employer's policy on outside writing.
- Pull request 29 merged in the learning repo, so the diagram standard this document points at exists on its `main`.
- While both sites are live, the hash map article is public at two addresses. The pipeline project settles which one stays and adds the redirect.
