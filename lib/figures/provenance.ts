import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { readJson } from "../read-json";
import { CONTENT, rootEntries } from "./load";

// A guide's traces and the Java they quote are copied from the learning repo, never written here.
// provenance.json records the commit they came from and each file's SHA-256, so a file edited by
// hand, or copied from another commit than the rest, fails the tests.

const FIGURE_FOLDERS = ["animations", "sources"];
const COMMIT = /^[0-9a-f]{40}$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const SHA = /^[0-9a-f]{64}$/;

/**
 * Every folder under `root` that holds an `animations/` or `sources/` folder, sorted. A root that is
 * not there holds none, as in a clone with no guide, since git keeps no empty folder.
 */
export function figureGuides(root = CONTENT): string[] {
  const top = rootEntries(root);
  if (top === null) return [];
  const found: string[] = [];
  const walk = (dir: string, entries = fs.readdirSync(dir, { withFileTypes: true })) => {
    const folders = entries.filter((e) => e.isDirectory());
    if (folders.some((e) => FIGURE_FOLDERS.includes(e.name))) found.push(dir);
    for (const folder of folders) if (!FIGURE_FOLDERS.includes(folder.name)) walk(path.join(dir, folder.name));
  };
  walk(root, top);
  return found.sort();
}

/** The copied files of a guide: every trace in `animations/` and every file in `sources/`. */
function copiedFiles(guideDir: string): string[] {
  const files: string[] = [];
  for (const folder of FIGURE_FOLDERS) {
    const dir = path.join(guideDir, folder);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (folder === "sources" || file.endsWith(".trace.json")) files.push(`${folder}/${file}`);
    }
  }
  return files.sort();
}

function isShaMap(files: unknown): files is Record<string, string> {
  return (
    typeof files === "object" &&
    files !== null &&
    !Array.isArray(files) &&
    Object.values(files).every((sha) => typeof sha === "string" && SHA.test(sha))
  );
}

/**
 * What is wrong with the repository and commit a provenance.json records, one message per problem,
 * each starting with `shown`, the file's name in messages. The figure checks and the guide's source
 * check both read them, so both use this.
 */
export function originProblems({ repo, commit }: { repo?: unknown; commit?: unknown }, shown: string): string[] {
  const problems: string[] = [];
  if (typeof repo !== "string" || !REPO.test(repo)) {
    problems.push(`${shown}: repo must be <owner>/<name> on GitHub, found ${JSON.stringify(repo)}`);
  }
  if (typeof commit !== "string" || !COMMIT.test(commit)) {
    problems.push(`${shown}: commit must be 40 lower-case hexadecimal characters, found ${JSON.stringify(commit)}`);
  }
  return problems;
}

/** What is wrong with a guide's provenance.json, one message per problem, or nothing. */
export function checkProvenance(guideDir: string): string[] {
  const guide = path.basename(guideDir);
  const copied = copiedFiles(guideDir);
  const record = path.join(guideDir, "provenance.json");
  const shown = `${guide}/provenance.json`;
  if (!fs.existsSync(record)) {
    return copied.length === 0
      ? []
      : [`${shown}: missing; a guide with figures records the commit its files were copied from`];
  }
  const { repo, commit, files } = readJson(record, shown) as { repo?: unknown; commit?: unknown; files?: unknown };
  if (!isShaMap(files)) return [`${shown}: files must map each copied file to its SHA-256`];

  const problems = originProblems({ repo, commit }, shown);
  for (const file of copied) {
    if (!(file in files)) problems.push(`${guide}/${file}: not listed in provenance.json`);
  }
  for (const [file, sha] of Object.entries(files)) {
    const full = path.join(guideDir, file);
    if (!fs.existsSync(full)) {
      problems.push(`${guide}/${file}: listed in provenance.json but not in the guide`);
      continue;
    }
    const actual = crypto.createHash("sha256").update(fs.readFileSync(full)).digest("hex");
    if (actual !== sha) {
      problems.push(
        `${guide}/${file}: its SHA-256 is not the one in provenance.json, so it was edited by hand: copy it again from the learning repo, ${String(repo)} at ${String(commit)}`,
      );
    }
  }
  return problems;
}
