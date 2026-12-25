// Mutation testing: Stryker changes the source one small way at a time (a flipped condition, an
// emptied string, a removed call) and runs the tests that cover that line. A change the tests
// still pass is a surviving mutant: behaviour nothing checks. `pnpm mutation` fails on any.
/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  // Named explicitly: Stryker's plugin discovery does not find it under pnpm's layout.
  plugins: ["@stryker-mutator/vitest-runner", "./stryker.ignorers.mjs"],
  // Leaves Tailwind class strings out. See stryker.ignorers.mjs.
  ignorers: ["class-names"],
  // test-gates.test.ts fails on any source file these globs miss and its list does not explain.
  // A new folder (components/, remotion/) gets its glob here, and in vitest.config.ts, with its
  // first source file: a glob that matches nothing makes Stryker warn.
  mutate: [
    "app/**/*.{ts,tsx}",
    "components/**/*.{ts,tsx}",
    "lib/**/*.{ts,tsx}",
    "remotion/**/*.{ts,tsx}",
    "scripts/**/*.{ts,tsx}",
    "!**/*.test.{ts,tsx}",
    // Remotion's bundle entry, excluded from coverage for the same reason: only `pnpm video` runs it.
    "!remotion/index.ts",
  ],
  // Stryker warns when static mutants (changes to module-level code, such as constants and page
  // metadata, which run once on load) are estimated to take 40% or more of the run time and each
  // costs at least twice a normal mutant (mutant-test-planner.js, `warnAboutSlow`). The warning is
  // about time, not correctness. Those mutants are run on purpose, because the gate is every mutant
  // and all of them are killed, so `ignoreStatic` stays off (test-gates.test.ts pins that) and only
  // this warning is silenced, no other (that test pins it too).
  warnings: { slow: false },
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  clearTextReporter: { allowColor: false, logTests: false },
  coverageAnalysis: "perTest",
  // Every mutant must be killed.
  thresholds: { high: 100, low: 100, break: 100 },
  // `pnpm mutation` reruns only mutants whose code or tests changed since the last run. That is for
  // quick iteration only: it can reuse a stale result (say, when a helper the mutated code calls
  // changes) and be wrong either way, and it keeps the results of files it no longer mutates.
  // `pnpm verify` and CI run `pnpm mutation:full`, which uses stryker.full.config.mjs: these
  // settings with this file switched off, so nothing an iteration run left can reach it.
  incremental: true,
  incrementalFile: "reports/stryker-incremental.json",
  // TypeScript 7 has no JavaScript API, so Stryker's TypeScript checker cannot load it and the
  // tsconfig is not read. `pnpm typecheck` covers types; a mutant that does not type-check still
  // has to be killed by a test.
  tsconfigFile: "",
  tempDirName: ".stryker-tmp",
  // Anchored to the repo root, so nested folders of the same name are still copied. content/ is
  // copied: the content tests read series.yaml, popular.yaml, home.yaml and about.md from it.
  // fixtures/ is copied because the content and figure tests read fixtures/content, and the
  // spelling test reads cspell.json. docs/ is copied too: backlog.test.ts reads docs/backlog.md and docs.test.ts
  // checks that the paths the guides name exist, docs/ among them. fixtures/ holds no source, so `mutate` has nothing to leave out of it.
  ignorePatterns: [
    "/.next",
    "/out",
    "/test-results",
    "/playwright-report",
    "/reports",
    // Git-ignored scratch notes, never read by a test.
    "/.superpowers",
  ],
};
