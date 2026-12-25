/**
 * Every figure the build has, by id: one list, so a figure added under `content/guides` or
 * `fixtures/content/guides` is added here once. The tests that pin every figure read it:
 * stills-fresh.test.ts, lib/figures/load.test.ts, lib/figures/provenance.test.ts,
 * lib/figures/still-route.test.ts, app/figures/[...id]/route.test.ts and e2e/pages.spec.ts.
 * Each test compares it with what the code finds, so a figure missing here, or listed and
 * missing from the content, fails them.
 */
export const COMMITTED_FIGURES = {
  /** Under content/guides: none until the hash map guide returns (docs/backlog.md). */
  site: [] as string[],
  /** Under fixtures/content/guides, for the kit. */
  fixtures: ["example/first-part/put", "hash-table/high-bits", "hash-table/put", "hash-table/resize"],
} as const;

/** Every committed figure's id, sorted as `listFigures` sorts them. */
export function committedFigureIds(): string[] {
  return [...COMMITTED_FIGURES.site, ...COMMITTED_FIGURES.fixtures].sort();
}

/** The guide folder of each figure in `ids`, once each, sorted: the id without its name. */
export function guidesOf(ids: readonly string[]): string[] {
  return [...new Set(ids.map((id) => id.slice(0, id.lastIndexOf("/"))))].sort();
}

/**
 * The kind a test uses to stand in for a second kind of trace. It has spaces, which no real kind
 * has, so a test that adds it to FIGURES for a moment can never overwrite, then delete, a real one.
 */
export const PROBE_KIND = "probe kind, tests only";
