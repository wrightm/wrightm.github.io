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
| A video of a kind other than the hash table | `remotion/TraceVideo.tsx` lays out hash table scenes and tweens between them itself. The registry's `drawing` gives one finished step with no move between steps, so drawing the video through it needs a new entry in `FigureKind` for a frame part way between two steps, and a redesign of `TraceVideo` | The second kind of trace, when its part wants a video | Figures |
| Typing your own input into a figure | A browser cannot run the Java | Its own design, later | Figures |
| A "verifying a change" skill | The rule and the gates cover it | If agents repeatedly get a hard part wrong, such as killing a surviving mutant | Site |
| A decorative ATLAS collision display on the homepage | Decoration, not recorded from code; needs its own decision | When Michael raises it | Michael |
| Site search | Too few articles to need it | About ten articles | Site |
| Visit counts or analytics | A new moving part | When Michael wants "popular" measured | Site |
| A dark theme | The approved look is light | When Michael asks | Site |
| Syntax colouring in code blocks | The mockup has none; a highlighter is a new dependency | When Michael asks, or the first article where plain code is hard to read | Site |
| Noticing when a copied trace or source file has changed in the learning repo | The site repo cannot see the learning repo; the provenance test only catches edits made here | With the pipeline | Pipeline |

## Decided against

| Item | Reason | Date |
|---|---|---|
