import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// docs/backlog.md keeps everything the build leaves out. Its rules: each entry says what the item
// is, why it was deferred, what would trigger it and which project owns it; a dropped item moves
// to "Decided against" with its reason, so it is not proposed again.
const BACKLOG = fs.readFileSync(path.join(import.meta.dirname, "docs", "backlog.md"), "utf8");

/** The lines of the section under `## <heading>`, up to the next `## ` heading. */
function section(heading: string): string[] {
  const lines = BACKLOG.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return end === -1 ? rest : rest.slice(0, end);
}

/** The cells of each row of the first table in a section: header first, the `|---|` line left out. */
function table(lines: string[]): string[][] {
  return lines
    .filter((line) => line.startsWith("|") && !/^\|[-| ]+\|$/.test(line))
    .map((line) => line.slice(1, -1).split("|").map((cell) => cell.trim()));
}

describe("the backlog", () => {
  it("every deferred row says what, why, trigger and owner", () => {
    const [header, ...rows] = table(section("Deferred"));
    expect(header).toEqual(["Item", "Why deferred", "Trigger", "Owner"]);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row, row.join(" | ")).toHaveLength(4);
      expect(row.filter((cell) => cell === ""), row.join(" | ")).toEqual([]);
    }
  });

  it("keeps a Decided against list", () => {
    const [header, ...rows] = table(section("Decided against"));
    expect(header).toEqual(["Item", "Reason", "Date"]);
    for (const row of rows) {
      expect(row, row.join(" | ")).toHaveLength(3);
      expect(row.filter((cell) => cell === ""), row.join(" | ")).toEqual([]);
    }
  });
});
