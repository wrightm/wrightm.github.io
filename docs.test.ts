import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The guides are README.md, CONTRIBUTING.md and CLAUDE.md. A guide that names a command, a file or
// a version that is not true is worse than none, so this reads them against the code: every
// `pnpm` script named is in package.json, the steps of `pnpm verify` listed are the script's in
// order, every repo path in backticks exists, and the Node and pnpm versions are the ones
// package.json asks for. Each rule is a small function, tried on samples that break it below and
// then run over the real guides. The helpers live here, as they do in test-gates.test.ts, so no
// source file joins the coverage and mutation globs for them.

const SITE = import.meta.dirname;
const GUIDES = ["README.md", "CONTRIBUTING.md", "CLAUDE.md"];

// Read inside each test, never at load, so a missing file fails that test and not the whole run.
const read = (file: string) => fs.readFileSync(path.join(SITE, file), "utf8");

type Package = { scripts: Record<string, string>; packageManager: string; engines: { node: string } };
const readPackage = () => JSON.parse(read("package.json")) as Package;

// ---- Code in a guide -------------------------------------------------------------------------

const FENCE = /^```[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;

/** The text inside each fenced block. */
function fencedBlocks(text: string): string[] {
  return [...text.matchAll(FENCE)].map((match) => match[1]!);
}

/** The text with its fenced blocks taken out. */
function proseOf(text: string): string {
  return text.replace(FENCE, "");
}

/** The text of each inline code span outside a fenced block, trimmed, empty ones left out. */
function inlineCode(text: string): string[] {
  return [...proseOf(text).matchAll(/`([^`\n]+)`/g)].map((match) => match[1]!.trim()).filter((span) => span !== "");
}

// ---- Rule 1: every pnpm script named exists --------------------------------------------------

/** pnpm's own commands, which are not scripts of package.json. */
const PNPM_COMMANDS = new Set(["install", "exec", "add", "remove", "dlx", "update"]);

/** What `pnpm <script>` names in code: inline spans and the lines of fenced blocks. `pnpm run x` names x. */
function scriptsNamed(text: string): string[] {
  const code = [...inlineCode(text), ...fencedBlocks(text).flatMap((block) => block.split("\n"))];
  return code
    .flatMap((piece) => [...piece.matchAll(/\bpnpm (?:run )?([a-z][\w:-]*)/g)].map((match) => match[1]!))
    .filter((name) => !PNPM_COMMANDS.has(name));
}

/** One message for each distinct `pnpm <script>` in the text that package.json does not have. */
function unknownScripts(text: string, scripts: Record<string, string>): string[] {
  return [...new Set(scriptsNamed(text))].filter((name) => !(name in scripts)).map((name) => `pnpm ${name}`);
}

// ---- Rule 2: the steps of pnpm verify, in order ----------------------------------------------

/**
 * Every list of commands a guide gives after "in order", one for each line that also names
 * `pnpm verify`, each up to the end of its sentence. Empty when no line does.
 */
function verifyLists(text: string): string[][] {
  return proseOf(text)
    .split("\n")
    .filter((line) => line.includes("`pnpm verify`") && line.includes("in order"))
    .map((line) => line.slice(line.indexOf("in order")).split(/\.\s/)[0]!)
    .map((sentence) => [...sentence.matchAll(/`([^`]+)`/g)].map((match) => match[1]!));
}

/** What is wrong with each verify list a guide gives, against the script's own steps. */
function verifyProblems(text: string, verify: string): string[] {
  const lists = verifyLists(text);
  if (lists.length === 0) return ["no line says what `pnpm verify` runs, in order"];
  const steps = verify.split(" && ").map((step) => step.trim());
  return lists
    .filter((listed) => listed.join(" | ") !== steps.join(" | "))
    .map((listed) => `lists ${listed.join(", ")}; the script runs ${steps.join(", ")}`);
}

// ---- Rule 3: every repo path in backticks exists ---------------------------------------------

/** Folders that hold build output or tool state. They are git-ignored, so a fresh clone, or CI before it builds, has none. */
const GENERATED = new Set([
  "out",
  "reports",
  ".next",
  "node_modules",
  "test-results",
  "playwright-report",
  ".stryker-tmp",
  "coverage",
]);

/** Extensions that make a bare name a file name. */
const FILE_NAME = /[\w-]\.(?:ts|tsx|js|mjs|json|md|yaml|yml|css|txt|svg|java)$/;

/**
 * The folder a template or glob names before its first placeholder or glob character: the
 * prefix up to its last slash, when that starts at a top-level entry that is not output.
 * `content/guides/<path>/index.md` names `content/guides`; `animations/<name>.svg` starts at no
 * top-level entry and names nothing.
 */
function fixedFolder(prefix: string, topLevel: ReadonlySet<string>): string | null {
  const slash = prefix.lastIndexOf("/");
  if (slash === -1) return null;
  const folder = prefix.slice(0, slash);
  const [first = ""] = folder.split("/");
  return topLevel.has(first) && !GENERATED.has(first) ? folder : null;
}

/**
 * The repo path an inline code span names, or null when it is not one. A path has no space, is
 * not an address (`://`, or a leading `/` for a
 * page of the site) and is not a package name (a leading `@`). It is a path when it ends in a file
 * extension (a bare name starting with `.` is an extension, not a file) or has a slash and starts
 * at a top-level entry of the repo. A span with a glob or placeholder (`*`, `<`, `>`, `{`, `|`)
 * names the folder before it (`fixedFolder`). Output folders (`GENERATED`) are never paths here. A figure id
 * such as `hash-map/put` starts at no top-level entry and ends in no extension, so it is not one.
 */
function repoPath(span: string, topLevel: ReadonlySet<string>): string | null {
  if (/\s|:\/\/|^[/@]/.test(span)) return null;
  const cut = span.search(/[*<>{|]/);
  if (cut !== -1) return fixedFolder(span.slice(0, cut), topLevel);
  const clean = span.replace(/\/$/, "");
  const [first = ""] = clean.split("/");
  if (GENERATED.has(first)) return null;
  const hasSlash = span.includes("/");
  if (FILE_NAME.test(clean) && (hasSlash || !clean.startsWith("."))) return clean;
  return hasSlash && topLevel.has(first) ? clean : null;
}

/**
 * Paths a guide names that live in another repo, so they are not here. Each is matched exactly,
 * never by pattern, and has its reason. An entry that no guide names fails
 * (`unusedElsewhere`), so the list cannot outlive the sentence that needed it.
 */
const ELSEWHERE: Readonly<Record<string, string>> = {
  ".claude/skills/architecture-diagrams/SKILL.md":
    "the learning repo's diagram standard, which CLAUDE.md sends diagram authors to; this repo has no copy",
  "scripts/check-diagrams.py": "the learning repo's diagram check, which runs there and not in this repo",
};

/** The distinct repo paths a guide names that `exists` says are not there, except those `elsewhere` allows. */
function missingPaths(
  text: string,
  topLevel: ReadonlySet<string>,
  exists: (file: string) => boolean,
  elsewhere: Readonly<Record<string, string>> = {},
): string[] {
  const named = inlineCode(text).flatMap((span) => repoPath(span, topLevel) ?? []);
  return [...new Set(named)].filter((file) => !exists(file) && !(file in elsewhere));
}

/** The entries of `elsewhere` that none of the guides names as a path. */
function unusedElsewhere(texts: string[], topLevel: ReadonlySet<string>, elsewhere: Readonly<Record<string, string>>): string[] {
  const named = new Set(texts.flatMap((text) => inlineCode(text).flatMap((span) => repoPath(span, topLevel) ?? [])));
  return Object.keys(elsewhere).filter((file) => !named.has(file));
}

/** Folders the walk for file names leaves out. */
const NOT_WALKED = new Set([...GENERATED, ".git", ".superpowers"]);

/** The names of every file under `dir`, outside the folders the walk leaves out. */
function fileNames(dir: string): Set<string> {
  const names = new Set<string>();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) names.add(entry.name);
    else if (!NOT_WALKED.has(entry.name)) for (const name of fileNames(path.join(dir, entry.name))) names.add(name);
  }
  return names;
}

/**
 * Whether a path from a guide is in the repo. A path with a slash must be there at that path. A
 * bare file name (the guides name `Root.tsx` inside `remotion/`, say) must be at the root or be
 * the name of some file in the repo.
 */
function repoHas(): (file: string) => boolean {
  let names: Set<string> | undefined;
  return (file) => {
    if (fs.existsSync(path.join(SITE, file))) return true;
    if (file.includes("/")) return false;
    names ??= fileNames(SITE);
    return names.has(file);
  };
}

const topLevelNames = (): Set<string> => new Set(fs.readdirSync(SITE));

// ---- Rule 4: the Node and pnpm versions ------------------------------------------------------

/** What each mention of `<tool> <version>` gets wrong: a version that is not `actual` or the start of it. */
function versionProblems(text: string, tool: string, actual: string): string[] {
  return [...text.matchAll(new RegExp(`\\b${tool} (\\d+(?:\\.\\d+)*)`, "g"))]
    .map((match) => match[1]!)
    .filter((version) => version !== actual && !actual.startsWith(`${version}.`))
    .map((version) => `${tool} ${version}, but package.json says ${actual}`);
}

const nodeVersion = (pkg: Package) => pkg.engines.node.replace(/^[>=^~\s]+/, "");
const pnpmVersion = (pkg: Package) => pkg.packageManager.replace(/^pnpm@/, "");

// ---- Other rules of the guides ---------------------------------------------------------------

/** The text of each Markdown heading, without its hashes. */
function headings(text: string): string[] {
  return proseOf(text)
    .split("\n")
    .flatMap((line) => /^#{1,6} (.+)$/.exec(line)?.[1] ?? []);
}

/** GitHub-only alert syntax (`> [!NOTE]`), which the site build does not render. */
const ALERT = /^>\s*\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/m;
/** Something shaped like an email address. */
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;

// ---- The rules, on samples that break them ---------------------------------------------------

describe("scriptsNamed and unknownScripts", () => {
  const scripts = { verify: "x", "test:coverage": "y", spell: "z" };

  it("finds a script in an inline span and in a fenced block", () => {
    expect(scriptsNamed("Run `pnpm spell`.\n\n```sh\npnpm test:coverage\n```\n")).toEqual(["spell", "test:coverage"]);
  });

  it("reads `pnpm run x` as x", () => {
    expect(scriptsNamed("`pnpm run spell`")).toEqual(["spell"]);
  });

  it("leaves out pnpm's own commands", () => {
    expect(scriptsNamed("`pnpm install --frozen-lockfile`, `pnpm exec playwright test`, `pnpm add x`, `pnpm dlx y`")).toEqual([]);
    expect(scriptsNamed("`pnpm remove x` and `pnpm update`")).toEqual([]);
  });

  it("reads only code, so the word pnpm in prose names nothing", () => {
    expect(scriptsNamed("pnpm is a package manager; pnpm verify is the gate")).toEqual([]);
  });

  it("does not read pnpm-lock.yaml as a command", () => {
    expect(scriptsNamed("`pnpm-lock.yaml`")).toEqual([]);
  });

  it("reports a script that package.json does not have, once", () => {
    expect(unknownScripts("`pnpm deploy` then `pnpm deploy` and `pnpm spell`", scripts)).toEqual(["pnpm deploy"]);
  });

  it("reports nothing when every script exists", () => {
    expect(unknownScripts("`pnpm spell` and `pnpm verify`", scripts)).toEqual([]);
  });
});

describe("verifyLists and verifyProblems", () => {
  const verify = "pnpm spell && pnpm typecheck && pnpm exec playwright test";
  const good = "`pnpm verify` runs, in order: `pnpm spell`, `pnpm typecheck` and `pnpm exec playwright test`. CI runs `pnpm spell` too.";

  it("lists the commands after 'in order' up to the end of the sentence", () => {
    expect(verifyLists(good)).toEqual([["pnpm spell", "pnpm typecheck", "pnpm exec playwright test"]]);
  });

  it("is empty when no line names `pnpm verify` and says 'in order'", () => {
    expect(verifyLists("Run `pnpm verify`.\nIt goes in order: `pnpm spell`.")).toEqual([]);
    expect(verifyLists("It runs, in order: `pnpm spell`.")).toEqual([]);
  });

  it("ignores a line inside a fenced block", () => {
    expect(verifyLists("```\n`pnpm verify` runs in order `pnpm spell`\n```\n")).toEqual([]);
  });

  it("gives every list in a guide, one for each line", () => {
    expect(verifyLists(`${good}\n\nlater\n\n${good}`)).toHaveLength(2);
  });

  it("fails a second list that is stale when the first is right", () => {
    const stale = "`pnpm verify` runs, in order: `pnpm spell` and `pnpm typecheck`.";
    expect(verifyProblems(`${good}\n\n${stale}`, verify)).toHaveLength(1);
    expect(verifyProblems(`${stale}\n\n${good}`, verify)).toHaveLength(1);
  });

  it("accepts the script's own steps, in order", () => {
    expect(verifyProblems(good, verify)).toEqual([]);
  });

  it("fails a list in the wrong order", () => {
    const swapped = "`pnpm verify` runs, in order: `pnpm typecheck`, `pnpm spell` and `pnpm exec playwright test`.";
    expect(verifyProblems(swapped, verify)).toHaveLength(1);
  });

  it("fails a list with a step missing, or one too many", () => {
    expect(verifyProblems("`pnpm verify` runs, in order: `pnpm spell` and `pnpm typecheck`.", verify)).toHaveLength(1);
    expect(verifyProblems(good.replace("`pnpm typecheck` and", "`pnpm typecheck`, `pnpm lint` and"), verify)).toHaveLength(1);
  });

  it("fails a guide that lists none", () => {
    expect(verifyProblems("Nothing here.", verify)).toEqual(["no line says what `pnpm verify` runs, in order"]);
  });
});

describe("repoPath", () => {
  const top = new Set(["lib", "docs", "e2e", "out", "app"]);

  it.each([
    ["lib/site.ts", "lib/site.ts"],
    ["lib/", "lib"],
    ["docs/backlog.md", "docs/backlog.md"],
    ["app/figures/[...id]/route.ts", "app/figures/[...id]/route.ts"],
    ["package.json", "package.json"],
    ["Root.tsx", "Root.tsx"],
    ["cspell.words.txt", "cspell.words.txt"],
    [".github/workflows/site.yml", ".github/workflows/site.yml"],
    ["libs/site.ts", "libs/site.ts"],
    ["lib/figures", "lib/figures"],
    ["lib/**/*.ts", "lib"],
    ["lib/*.{ts,tsx}", "lib"],
    ["docs/superpowers/<plan>.md", "docs/superpowers"],
    ["docs/*", "docs"],
    ["lib/a|b.ts", "lib"],
  ])("%s is the path %s", (span, path) => {
    expect(repoPath(span, top)).toBe(path);
  });

  it.each([
    ["a placeholder on its own", "<name>.trace.json"],
    ["an alternative", "a.ts|b.ts"],
    ["a template with no top-level folder before it", "animations/<name>.svg"],
    ["a glob that starts at once", "*.test.ts"],
    ["a template inside a bare name", "lib<x>"],
    ["a glob under build output", "out/**/*.html"],
    ["a command", "pnpm build"],
    ["an address", "https://github.com/wrightm/x.md"],
    ["a page of the site", "/guides/hash-map/"],
    ["a page that looks like a file", "/feed.xml"],
    ["a package", "@remotion/fonts"],
    ["a package with an extension-like end", "@scope/pkg.js"],
    ["a figure id", "hash-map/put"],
    ["an extension", ".md"],
    ["a test file pattern", ".test.ts"],
    ["a word", "Mermaid"],
    ["a word that is a top-level name", "lib"],
    ["a version", "10.30.3"],
    ["a host", "wrightm.github.io"],
  ])("%s, %s, is not a path", (_why, span) => {
    expect(repoPath(span, top)).toBeNull();
  });

  it("names the folder before a placeholder, so a wrong one can be found", () => {
    expect(repoPath("content/gides/<path>/index.md", new Set(["content"]))).toBe("content/gides");
    expect(repoPath("content/guides/<path>/index.md", new Set(["content"]))).toBe("content/guides");
  });

  it("leaves out build output, which a fresh clone does not have", () => {
    for (const span of ["out/", "out/figures/hash-map/put.svg", "reports/mutation/mutation.json", ".next/", "node_modules/x/y.js"]) {
      expect(repoPath(span, new Set(["out", "reports", ".next", "node_modules"])), span).toBeNull();
    }
  });

  it("leaves out each of the generated folders", () => {
    for (const folder of ["out", "reports", ".next", "node_modules", "test-results", "playwright-report", ".stryker-tmp", "coverage"]) {
      expect(repoPath(`${folder}/x.json`, new Set([folder])), folder).toBeNull();
    }
  });

  it("takes a path that starts with a dot-folder and names a file", () => {
    expect(repoPath(".github/dependabot.yml", top)).toBe(".github/dependabot.yml");
  });

  it("takes each file extension the guides use", () => {
    for (const extension of ["ts", "tsx", "js", "mjs", "json", "md", "yaml", "yml", "css", "txt", "svg", "java"]) {
      expect(repoPath(`a/b.${extension}`, top), extension).toBe(`a/b.${extension}`);
    }
    expect(repoPath("a/b.png", top)).toBeNull();
  });
});

describe("missingPaths", () => {
  const top = new Set(["lib"]);
  const there = (file: string) => file === "lib/site.ts" || file === "package.json";

  it("names a path that does not exist, once", () => {
    expect(missingPaths("See `lib/gone.ts`, `lib/gone.ts` and `lib/site.ts`.", top, there)).toEqual(["lib/gone.ts"]);
  });

  it("names a missing bare file name", () => {
    expect(missingPaths("Edit `nothing.json`.", top, there)).toEqual(["nothing.json"]);
  });

  it("finds a wrong folder in a template path", () => {
    const folders = (file: string) => file === "lib" || file === "lib/site.ts";
    expect(missingPaths("`lib/<name>.ts` and `lib/**/*.ts`", top, folders)).toEqual([]);
    expect(missingPaths("`lib/gides/<name>/index.md`", top, folders)).toEqual(["lib/gides"]);
    expect(missingPaths("`lib/{a,b}/x.ts` and `lib/gone/*`", top, folders)).toEqual(["lib/gone"]);
  });

  it("lets through a path that another repo holds, only when it is on the list exactly", () => {
    const other = { "lib/theirs.ts": "it lives in the other repo" };
    expect(missingPaths("`lib/theirs.ts`", top, there, other)).toEqual([]);
    expect(missingPaths("`lib/theirs.ts`", top, there)).toEqual(["lib/theirs.ts"]);
    expect(missingPaths("`lib/theirs.tsx` and `lib/their.ts` and `lib/theirs.ts`", top, there, other)).toEqual([
      "lib/theirs.tsx",
      "lib/their.ts",
    ]);
  });

  it("fails an entry of the list that no guide names, and none that one does", () => {
    const other = { "lib/theirs.ts": "x", "lib/gone.ts": "y" };
    expect(unusedElsewhere(["See `lib/theirs.ts`.", "nothing"], top, other)).toEqual(["lib/gone.ts"]);
    expect(unusedElsewhere(["See `lib/theirs.ts`.", "and `lib/gone.ts`"], top, other)).toEqual([]);
    expect(unusedElsewhere(["lib/theirs.ts and lib/gone.ts in prose"], top, other)).toEqual(["lib/theirs.ts", "lib/gone.ts"]);
  });

  it("passes paths that exist", () => {
    expect(missingPaths("`lib/site.ts` and `package.json`", top, there)).toEqual([]);
  });

  it("looks only at inline code, not prose or fenced blocks", () => {
    expect(missingPaths("lib/gone.ts\n\n```\nlib/gone.ts\n```\n", top, there)).toEqual([]);
  });
});

describe("fileNames and repoHas", () => {
  it("finds the files of the repo, leaving out build output and tool state", () => {
    const names = fileNames(SITE);
    expect(names).toContain("package.json");
    expect(names).toContain("Root.tsx");
    expect(names).toContain("provenance.json");
    expect(names).not.toContain("mutation.json");
  });

  it("finds a path, and a bare name that is somewhere in the repo", () => {
    const has = repoHas();
    expect(has("lib/site.ts")).toBe(true);
    expect(has("package.json")).toBe(true);
    expect(has("Root.tsx")).toBe(true);
    expect(has("app/figures/[...id]/route.ts")).toBe(true);
  });

  it("does not find a path with a slash that is not there, even when its name is", () => {
    const has = repoHas();
    expect(has("lib/Root.tsx")).toBe(false);
    expect(has("NoSuchFile.ts")).toBe(false);
  });
});

describe("versionProblems", () => {
  it("accepts the version, or the start of it", () => {
    expect(versionProblems("Node 22.13 or later", "Node", "22.13")).toEqual([]);
    expect(versionProblems("Node 22 in CI", "Node", "22.13")).toEqual([]);
    expect(versionProblems("pnpm 10 or pnpm 10.30.3", "pnpm", "10.30.3")).toEqual([]);
  });

  it("fails a version that is not the one", () => {
    expect(versionProblems("Node 20 or later", "Node", "22.13")).toEqual(["Node 20, but package.json says 22.13"]);
    expect(versionProblems("pnpm 9", "pnpm", "10.30.3")).toHaveLength(1);
  });

  it("fails a version that only starts with the same digits", () => {
    expect(versionProblems("Node 22.1", "Node", "22.13")).toHaveLength(1);
    expect(versionProblems("pnpm 10.3", "pnpm", "10.30.3")).toHaveLength(1);
    expect(versionProblems("Node 2", "Node", "22.13")).toHaveLength(1);
  });

  it("fails a later minor version than the one asked for", () => {
    expect(versionProblems("Node 22.18", "Node", "22.13")).toHaveLength(1);
  });

  it("reports each wrong mention", () => {
    expect(versionProblems("Node 20, Node 22.13, Node 18", "Node", "22.13")).toHaveLength(2);
  });

  it("reads only the tool it is asked about, as a whole word", () => {
    expect(versionProblems("pnpm 9 and Nodes 5", "Node", "22.13")).toEqual([]);
    expect(versionProblems("Node 20 and xpnpm 9", "pnpm", "10.30.3")).toEqual([]);
  });

  it("reads the versions from package.json", () => {
    const pkg = { scripts: {}, packageManager: "pnpm@10.30.3", engines: { node: ">=22.13" } };
    expect(nodeVersion(pkg)).toBe("22.13");
    expect(pnpmVersion(pkg)).toBe("10.30.3");
    expect(nodeVersion({ ...pkg, engines: { node: "^22.13" } })).toBe("22.13");
  });
});

describe("headings, ALERT and EMAIL", () => {
  it("lists headings of every level and not a hash inside a fenced block", () => {
    expect(headings("# One\n\ntext\n\n## Two\n\n```sh\n# a comment\n```\n\n###### Six\n#NotAHeading\n")).toEqual(["One", "Two", "Six"]);
  });

  it("finds GitHub-only alert syntax", () => {
    expect(ALERT.test("> [!NOTE]\n> text")).toBe(true);
    expect(ALERT.test("text\n>[!WARNING] x")).toBe(true);
    expect(ALERT.test("> a plain quote")).toBe(false);
    expect(ALERT.test("An array [!NOTE] is not a quote")).toBe(false);
  });

  it("finds an email address", () => {
    expect(EMAIL.test("write to a.b+c@example.co.uk")).toBe(true);
    expect(EMAIL.test("@remotion/fonts and @types/node")).toBe(false);
    expect(EMAIL.test("actions/checkout@3d3c42e5 # v7")).toBe(false);
  });
});

// ---- The real guides -------------------------------------------------------------------------

describe("the guides", () => {
  it.each(GUIDES)("%s exists and is not empty", (guide) => {
    expect(read(guide).trim().length).toBeGreaterThan(200);
  });

  it.each(GUIDES)("%s names only pnpm scripts that exist", (guide) => {
    const text = read(guide);
    expect(scriptsNamed(text).length).toBeGreaterThan(0);
    expect(unknownScripts(text, readPackage().scripts)).toEqual([]);
  });

  it.each(GUIDES)("%s lists the steps of pnpm verify as the script runs them", (guide) => {
    expect(verifyProblems(read(guide), readPackage().scripts.verify!)).toEqual([]);
  });

  it.each(GUIDES)("%s names only repo paths that exist", (guide) => {
    const text = read(guide);
    const top = topLevelNames();
    const exists = repoHas();
    const named = inlineCode(text).filter((span) => repoPath(span, top) !== null);
    expect(named.length).toBeGreaterThan(5);
    expect(missingPaths(text, top, exists, ELSEWHERE)).toEqual([]);
  });

  it("name every path in the list of paths that live in another repo, and give each a reason", () => {
    expect(unusedElsewhere(GUIDES.map(read), topLevelNames(), ELSEWHERE)).toEqual([]);
    for (const [file, reason] of Object.entries(ELSEWHERE)) expect(reason.length, file).toBeGreaterThan(10);
  });

  it("find no path of the list in this repo, so an entry is dropped once the file is copied here", () => {
    const exists = repoHas();
    expect(Object.keys(ELSEWHERE).filter((file) => exists(file))).toEqual([]);
  });

  it.each(GUIDES)("%s names the Node version package.json asks for", (guide) => {
    const text = read(guide);
    expect(text).toMatch(/\bNode \d/);
    expect(versionProblems(text, "Node", nodeVersion(readPackage()))).toEqual([]);
  });

  it.each(["README.md", "CONTRIBUTING.md"])("%s names the pnpm version package.json asks for", (guide) => {
    const text = read(guide);
    expect(text).toMatch(/\bpnpm \d/);
    expect(versionProblems(text, "pnpm", pnpmVersion(readPackage()))).toEqual([]);
  });

  it.each(GUIDES)("%s uses no GitHub-only alert syntax and no email address", (guide) => {
    const text = read(guide);
    expect(ALERT.test(text)).toBe(false);
    expect(EMAIL.test(text)).toBe(false);
  });

  it("README.md has the sections a stranger needs", () => {
    expect(headings(read("README.md"))).toEqual([
      "Michael Wright's site",
      "What it is",
      "Run it",
      "The pages",
      "Where things live",
      "How a figure works",
      "The gates",
      "Where it stands",
    ]);
  });

  it("CONTRIBUTING.md has the sections of a contributor's guide", () => {
    expect(headings(read("CONTRIBUTING.md"))).toEqual([
      "Contributing",
      "Add a guide by hand",
      "Add a figure to a guide",
      "Redraw the stills",
      "Make a video",
      "The kit",
      "The backlog",
      "How a pull request is checked",
      "Before a guide is published",
      "The fresh reader",
      "The captions-only reader",
    ]);
  });

  it("CONTRIBUTING.md carries both reader briefs and the rule that the reports go to Michael", () => {
    const text = read("CONTRIBUTING.md");
    expect(text).toContain("You are a fresh reader. Read exactly one file and no other:");
    expect(text).toContain("You are a fresh reader. Read exactly these files and no others:");
    expect(text).toContain("Do not suggest rewrites.");
    expect(text).toMatch(/reports go to Michael/);
    expect(text).toMatch(/rewrites nothing/);
  });
});
