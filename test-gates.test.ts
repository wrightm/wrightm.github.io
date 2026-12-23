import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import playwright from "./playwright.config";
import { DEFAULTS } from "./scripts/serve";
import stryker from "./stryker.config.mjs";
import vitest from "./vitest.config";

// The coverage and mutation gates only see the files their globs name. A source file in a new
// folder, or with an extension the globs leave out, would escape both without failing anything,
// so this walks the site and fails, naming the file, on any source file neither gate sees.

const SITE = import.meta.dirname;
const SOURCE = /\.(?:ts|tsx|js|mjs|jsx)$/;

/**
 * Folders at the site's root that hold no hand-written source: dependencies, build output,
 * generated files, tests. Each is a path from the root, so a folder deeper down that shares a
 * name, such as lib/content, is still searched.
 */
const SKIPPED_FOLDERS = new Set([
  "node_modules",
  ".next",
  "out",
  "content",
  "fixtures",
  "docs",
  "coverage",
  "reports",
  ".stryker-tmp",
  "test",
  "e2e",
  "public",
  // Also generated or untracked: Playwright's output.
  "test-results",
  "playwright-report",
  // The site is the repo root, so git's own folder and the git-ignored scratch notes are here too.
  ".git",
  ".superpowers",
]);

/** Tool configuration at the site root, read by the tools themselves rather than run by tests. */
const CONFIG_FILES = new Set([
  "next-env.d.ts",
  "next.config.ts",
  "playwright.config.ts",
  "postcss.config.mjs",
  "stryker.config.mjs",
  "stryker.full.config.mjs",
  "vitest.config.ts",
]);

/**
 * The setup file Stryker's Vitest runner writes at the root of its sandbox, one per worker
 * (`localSetupFile` in @stryker-mutator/vitest-runner's vitest-test-runner.js). It is Stryker's,
 * not the site's, and the workers write it while the walk below may be running.
 */
function isStrykerSetup(relative: string): boolean {
  return /^stryker-setup-\d+\.js$/.test(relative);
}

/** Source files coverage leaves out on purpose, each with its reason. */
const NOT_COVERED: Record<string, string> = {
  "remotion/index.ts":
    "Remotion's bundle entry: it only calls registerRoot, which needs Remotion's bundler; `pnpm video` bundles and runs it, and Root, which it registers, is tested",
};

/** Source files mutation testing leaves out on purpose, each with its reason. */
const NOT_MUTATED: Record<string, string> = {
  "remotion/index.ts": "Remotion's bundle entry, excluded from coverage for the same reason: only `pnpm video` runs it",
  "stryker.ignorers.mjs":
    "Stryker's own plugin, loaded by the Stryker process from the unmutated file; its rule is covered by stryker.ignorers.test.ts",
};

/** Every source file under `dir`, relative to the site, skipping tests and the folders above. */
function sourceFiles(dir = SITE): string[] {
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const relative = path.relative(SITE, full).split(path.sep).join("/");
    if (entry.isDirectory()) {
      if (!SKIPPED_FOLDERS.has(relative)) found.push(...sourceFiles(full));
    } else if (
      SOURCE.test(entry.name) &&
      !/\.test\.[^.]+$/.test(entry.name) &&
      !CONFIG_FILES.has(relative) &&
      !isStrykerSetup(relative)
    ) {
      found.push(relative);
    }
  }
  return found.sort();
}

/** A glob as the gates write them (`**`, `*` and `{a,b}`) as a regular expression. */
function globToRegExp(glob: string): RegExp {
  let source = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    if (glob.startsWith("**/", i)) {
      source += "(?:.*/)?";
      i += 2;
    } else if (c === "*") source += "[^/]*";
    else if (c === "{") source += "(?:";
    else if (c === "}") source += ")";
    else if (c === ",") source += "|";
    else source += c.replace(/[.+?^$()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`);
}

const matchesAny = (file: string, globs: string[]) => globs.some((glob) => globToRegExp(glob).test(file));

const coverage = vitest.test!.coverage as { include: string[]; exclude: string[] };
const isCovered = (file: string) => matchesAny(file, coverage.include) && !matchesAny(file, coverage.exclude);

const mutate = stryker.mutate as string[];
const isMutated = (file: string) =>
  matchesAny(file, mutate.filter((glob) => !glob.startsWith("!"))) &&
  !matchesAny(file, mutate.filter((glob) => glob.startsWith("!")).map((glob) => glob.slice(1)));

describe("globToRegExp", () => {
  it.each([
    ["app/**/*.{ts,tsx}", "app/page.tsx", true],
    ["app/**/*.{ts,tsx}", "app/a/b/page.ts", true],
    ["app/**/*.{ts,tsx}", "app/page.js", false],
    ["app/**/*.{ts,tsx}", "apps/page.ts", false],
    ["**/*.test.{ts,tsx}", "a.test.ts", true],
    ["mdx-components.tsx", "mdx-components.tsx", true],
    ["mdx-components.tsx", "mdx-componentsXtsx", false],
  ])("%s matches %s: %s", (glob, file, matches) => {
    expect(globToRegExp(glob).test(file)).toBe(matches);
  });
});

describe("isStrykerSetup", () => {
  it.each([
    ["stryker-setup-0.js", true],
    ["stryker-setup-12.js", true],
    ["stryker-setup.js", false],
    ["stryker-setup-0.ts", false],
    ["stryker-setup-x.js", false],
    ["lib/stryker-setup-0.js", false],
    ["xstryker-setup-0.js", false],
  ])("%s is a file Stryker's Vitest runner writes: %s", (file, written) => {
    expect(isStrykerSetup(file)).toBe(written);
  });
});

describe("the test gates", () => {
  let found: string[] | undefined;
  /** The source files, found once, when a test first asks, so that a fault fails a test and not the file. */
  const files = () => (found ??= sourceFiles());

  it("find the site's source files", () => {
    expect(files()).toContain("lib/site.ts");
    expect(files()).toContain("stryker.ignorers.mjs");
    expect(files()).not.toContain("vitest.config.ts");
  });

  // The skipped folders are the site's own, at its root. A source folder deeper down that shares a
  // name with one, as lib/content shares content's, is still searched.
  it.each(["lib/content/frontmatter.ts", "lib/content/guides.ts"])("find %s, below a folder named like a skipped one", (file) => {
    expect(files()).toContain(file);
  });

  it("measure the coverage of every source file, unless it is left out with a reason", () => {
    expect(files().filter((file) => !isCovered(file) && !(file in NOT_COVERED))).toEqual([]);
  });

  it("mutate every source file, unless it is left out with a reason", () => {
    expect(files().filter((file) => !isMutated(file) && !(file in NOT_MUTATED))).toEqual([]);
  });

  it("leave out only files that exist and that the gate would otherwise miss", () => {
    expect(Object.keys(NOT_COVERED).filter((file) => !files().includes(file) || isCovered(file))).toEqual([]);
    expect(Object.keys(NOT_MUTATED).filter((file) => !files().includes(file) || isMutated(file))).toEqual([]);
  });
});

describe("the Stryker settings", () => {
  // Static mutants (module-level constants) are slow to run, so Stryker can warn about them, or skip
  // them with ignoreStatic. The gate is every mutant, so skipping stays off; only the warning is
  // silenced, and only that one.
  it("do not skip static mutants", () => {
    expect((stryker as { ignoreStatic?: boolean }).ignoreStatic ?? false).toBe(false);
  });

  it("silence the slow-run warning and no other", () => {
    expect((stryker as { warnings?: unknown }).warnings).toEqual({ slow: false });
  });

  // `pnpm mutation` keeps its results in the incremental file. A run that reads that file, even
  // one with --force, puts every old mutant outside the files it now mutates back in its report,
  // with the old result and untested (the loop after "Make sure that old mutants that didn't run
  // this time around aren't forgotten" in @stryker-mutator/core's incremental-differ.js). So one
  // iteration run that mutated a test file left that file's survivors in every later report. The
  // full run reads no incremental file, and differs from the iteration settings in nothing else.
  it("run every mutant afresh in `pnpm mutation:full`, reading no incremental file", async () => {
    const scripts = (JSON.parse(fs.readFileSync(path.join(SITE, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    }).scripts;
    expect(scripts["mutation:full"]).toBe("stryker run stryker.full.config.mjs");
    const full = ((await import(path.join(SITE, "stryker.full.config.mjs"))) as { default: unknown }).default;
    expect(full).toEqual({ ...stryker, incremental: false });
  });
});

describe("the Vitest settings", () => {
  // Each test file runs in a fresh worker, so no module state (FIGURES, a mock) leaks between
  // files. That is Vitest's default; it is written down because Vitest's "faster with isolate:
  // false" hint is printed only when isolation was left to the default (reportIsolateDiagnostic in
  // vitest's cli-api chunk), and test output stays clean.
  it("isolate each test file, set explicitly", () => {
    expect(vitest.test?.isolate).toBe(true);
  });
});

describe("the Playwright settings", () => {
  const webServer = playwright.webServer as { command: string; url: string; reuseExistingServer: boolean };
  const local = `http://localhost:${DEFAULTS.port}/`;

  // A server already on the port may be another site's (the learning repo's preview, say), and
  // reusing it would test the wrong site. A busy port has to fail loudly instead.
  it("start their own server and never reuse one already on the port", () => {
    expect(webServer.command).toBe("pnpm serve");
    expect(webServer.reuseExistingServer).toBe(false);
  });

  // A page's weight is the same bytes in every browser, so it is measured once, in Chrome. The
  // other two projects leave out the tests tagged for Chrome alone, rather than skipping them.
  it("run the tests tagged @chromium-only in chromium and no other project", () => {
    const projects = Object.fromEntries((playwright.projects ?? []).map((p) => [p.name, p]));
    expect(Object.keys(projects)).toEqual(["chromium", "webkit", "phone"]);
    expect(projects.chromium!.grepInvert).toBeUndefined();
    for (const name of ["webkit", "phone"]) {
      const invert = projects[name]!.grepInvert as RegExp;
      expect(invert.test("every page's weight / @chromium-only")).toBe(true);
      expect(invert.test("every page / @other")).toBe(false);
    }
  });

  it("test the address that pnpm serve listens on by default", () => {
    expect(webServer.url).toBe(local);
    expect(playwright.use?.baseURL).toBe(local);
  });
});
