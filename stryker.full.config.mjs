// The settings `pnpm mutation:full` runs, which `pnpm verify` and CI use: the iteration settings in
// stryker.config.mjs with the incremental file switched off. A run that reads that file, even with
// --force, puts back every old mutant outside the files it now mutates, with its old result and
// untested, so an earlier `pnpm mutation --mutate ...` run could change this one's score. This run
// neither reads nor writes it. test-gates.test.ts pins that this is the only difference.
import base from "./stryker.config.mjs";

/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default { ...base, incremental: false };
