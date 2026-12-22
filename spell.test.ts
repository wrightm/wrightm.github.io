import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tempDir, writeFiles } from "./test/temp";

// The spelling check runs over the articles and the two YAML lists under content/, the three guides
// and the skills under .claude/skills/. It is British, it skips code, and a word is added to
// cspell.words.txt only when it is a name or a term of art.
const SITE = import.meta.dirname;
const pkg = JSON.parse(fs.readFileSync(path.join(SITE, "package.json"), "utf8")) as { scripts: Record<string, string> };
const config = JSON.parse(fs.readFileSync(path.join(SITE, "cspell.json"), "utf8")) as Record<string, unknown>;

/** The files the check reads besides content/: the guides and the skills. */
const GUIDES_AND_SKILLS = ["README.md", "CONTRIBUTING.md", "CLAUDE.md", ".claude/skills/figures/SKILL.md"];

/**
 * Runs cspell as `pnpm spell` does, in a folder holding a copy of the real configuration and word
 * list and `files` at the paths given, so the check reads the configuration's own file globs.
 */
function spell(files: Record<string, string>) {
  const dir = tempDir("spell");
  const copied = Object.fromEntries(
    ["cspell.json", "cspell.words.txt"].map((name) => [name, fs.readFileSync(path.join(SITE, name), "utf8")]),
  );
  writeFiles(dir, { ...copied, ...Object.fromEntries(Object.entries(files).map(([name, text]) => [name, text])) });
  // The copy finds the dictionary package through the site's node_modules.
  fs.symlinkSync(path.join(SITE, "node_modules"), path.join(dir, "node_modules"));
  const run = spawnSync(path.join(SITE, "node_modules", ".bin", "cspell"), ["--no-progress", "--no-color"], { encoding: "utf8", cwd: dir });
  return { code: run.status, output: `${run.stdout}${run.stderr}` };
}

describe("the spelling check", () => {
  it("is the spell script, and the first step of pnpm verify", () => {
    expect(pkg.scripts.spell).toBe("cspell --no-progress");
    expect(pkg.scripts.verify?.startsWith("pnpm spell && pnpm typecheck && ")).toBe(true);
  });

  it("checks British spelling in the articles and the YAML under content/, the guides and the skills", () => {
    expect(config.language).toBe("en-GB");
    expect(config.files).toEqual(["content/**/*.{md,yaml}", "README.md", "CONTRIBUTING.md", "CLAUDE.md", ".claude/skills/**/*.md"]);
  });

  it("keeps a word list of names and terms of art, one word to a line, with no blank line or duplicate", () => {
    const words = fs.readFileSync(path.join(SITE, "cspell.words.txt"), "utf8").trimEnd().split("\n");
    expect(words).toContain("Lucene");
    expect(words).toContain("HashMap");
    expect(words.every((w) => /^\S+$/.test(w))).toBe(true);
    expect(new Set(words.map((w) => w.toLowerCase())).size).toBe(words.length);
  });

  it("passes British spelling, the names on the word list, and a misspelling in code", () => {
    const { code, output } = spell({
      "content/ok.md": [
        "The colour of a neighbouring Lucene HashMap, organised.",
        "",
        "```java",
        "int recieve = zxqvw;",
        "```",
        "",
        "Call `qwxzy` to start.",
        "",
      ].join("\n"),
    });
    expect({ code, output: output.includes("Unknown word") }).toEqual({ code: 0, output: false });
  });

  it("fails a misspelling in an article, naming the file and the word", () => {
    const { code, output } = spell({ "content/bad.md": "A sentence with a recieve in it.\n" });
    expect(code).toBe(1);
    expect(output).toContain("bad.md");
    expect(output).toContain("recieve");
  });

  // The British dictionary still knows some American spellings ("color"), so only those it does not know fail.
  it("fails an American spelling the British dictionary does not know", () => {
    const { code, output } = spell({ "content/us.md": "The neighborhood.\n" });
    expect(code).toBe(1);
    expect(output).toContain("neighborhood");
  });

  it("fails a misspelling in YAML", () => {
    const { code, output } = spell({ "content/list.yaml": "- slug: x\n  summary: A sumary of it.\n" });
    expect(code).toBe(1);
    expect(output).toContain("sumary");
  });

  it.each(GUIDES_AND_SKILLS)("fails a misspelling in %s, naming the file and the word", (file) => {
    const { code, output } = spell({ [file]: "A guide with a recieve in it.\n" });
    expect(code).toBe(1);
    expect(output).toContain(file);
    expect(output).toContain("recieve");
  });

  it("leaves other Markdown alone, such as the design under docs/", () => {
    const { code, output } = spell({ "content/ok.md": "Fine.\n", "docs/plan.md": "A recieve.\n" });
    expect({ code, output: output.includes("recieve") }).toEqual({ code: 0, output: false });
  });
});
