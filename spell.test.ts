import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tempDir, writeFiles } from "./test/temp";

// The spelling check runs over the articles and the two YAML lists under content/. It is British,
// it skips code, and a word is added to cspell.words.txt only when it is a name or a term of art.
const SITE = import.meta.dirname;
const pkg = JSON.parse(fs.readFileSync(path.join(SITE, "package.json"), "utf8")) as { scripts: Record<string, string> };
const config = JSON.parse(fs.readFileSync(path.join(SITE, "cspell.json"), "utf8")) as Record<string, unknown>;

/** Runs cspell, as `pnpm spell` does, over `files` instead of over content/. */
function spell(files: Record<string, string>) {
  const dir = tempDir("spell");
  writeFiles(dir, files);
  const run = spawnSync(
    path.join(SITE, "node_modules", ".bin", "cspell"),
    ["--no-progress", "--no-color", "--config", path.join(SITE, "cspell.json"), ...Object.keys(files).map((f) => path.join(dir, f))],
    { encoding: "utf8", cwd: dir },
  );
  return { code: run.status, output: `${run.stdout}${run.stderr}` };
}

describe("the spelling check", () => {
  it("is the spell script, and the first step of pnpm verify", () => {
    expect(pkg.scripts.spell).toBe("cspell --no-progress");
    expect(pkg.scripts.verify?.startsWith("pnpm spell && pnpm typecheck && ")).toBe(true);
  });

  it("checks British spelling in the articles and the YAML under content/", () => {
    expect(config.language).toBe("en-GB");
    expect(config.files).toEqual(["content/**/*.{md,yaml}"]);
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
      "ok.md": [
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
    const { code, output } = spell({ "bad.md": "A sentence with a recieve in it.\n" });
    expect(code).toBe(1);
    expect(output).toContain("bad.md");
    expect(output).toContain("recieve");
  });

  it("fails an American spelling", () => {
    const { code, output } = spell({ "us.md": "The color of the neighborhood.\n" });
    expect(code).toBe(1);
    expect(output).toContain("color");
  });

  it("fails a misspelling in YAML", () => {
    const { code, output } = spell({ "list.yaml": "- slug: x\n  summary: A sumary of it.\n" });
    expect(code).toBe(1);
    expect(output).toContain("sumary");
  });
});
