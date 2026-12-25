import { describe, expect, it } from "vitest";
import { splitFrontMatter } from "./frontmatter";

const FILE = "guides/g/index.md";
const MINIMUM = ["title: A title", "summary: A summary.", "date: 2026-01-10", "tags: [one, two]"];

/** A file of front matter made of `lines`, then a body. */
const page = (lines: string[], body = "Body text.\n") => `---\n${lines.join("\n")}\n---\n${body}`;
const failure = (text: string) => {
  try {
    splitFrontMatter(text, FILE);
  } catch (error) {
    return (error as Error).message;
  }
  return "did not throw";
};

describe("splitFrontMatter", () => {
  it("returns the front matter and the body that follows it", () => {
    expect(splitFrontMatter(page(MINIMUM), FILE)).toEqual({
      data: { title: "A title", summary: "A summary.", date: "2026-01-10", tags: ["one", "two"] },
      body: "Body text.\n",
    });
  });

  it("keeps the series and the part", () => {
    const { data } = splitFrontMatter(page([...MINIMUM, "series: lucene", "part: 3"]), FILE);
    expect(data).toMatchObject({ series: "lucene", part: 3 });
  });

  it("keeps the source, the address on GitHub of the folder the guide was written in, at one commit", () => {
    const source = "https://github.com/wrightm/dsa-and-system-design-patterns/blob/182132d30a7c2cee4b3b3a2fc6a37be3ccd9c9ed/data-structures/src/";
    expect(splitFrontMatter(page([...MINIMUM, `source: ${source}`]), FILE).data.source).toBe(source);
  });

  it("accepts a source at the root of a repository", () => {
    const source = `https://github.com/o/r.js/blob/${"a".repeat(40)}/`;
    expect(splitFrontMatter(page([...MINIMUM, `source: ${source}`]), FILE).data.source).toBe(source);
  });

  it("accepts a folder whose name starts with a dot, such as .github", () => {
    const source = `https://github.com/o/r/blob/${"a".repeat(40)}/.github/x.y/`;
    expect(splitFrontMatter(page([...MINIMUM, `source: ${source}`]), FILE).data.source).toBe(source);
  });

  it("has no source unless one is given", () => {
    expect(splitFrontMatter(page(MINIMUM), FILE).data).not.toHaveProperty("source");
  });

  it("accepts an empty list of tags", () => {
    expect(splitFrontMatter(page(["title: T", "summary: S", "date: 2026-02-28", "tags: []"]), FILE).data.tags).toEqual([]);
  });

  it("reads Windows line endings, and a closing fence with spaces after it", () => {
    const text = page(MINIMUM, "One\n\nTwo\n").replace(/\n/g, "\r\n").replace("---\r\nOne", "---  \r\nOne");
    expect(splitFrontMatter(text, FILE).body).toBe("One\n\nTwo\n");
  });

  it("reads an opening fence with spaces after it", () => {
    expect(splitFrontMatter(`---  \n${MINIMUM.join("\n")}\n---\nBody\n`, FILE).body).toBe("Body\n");
  });

  it("leaves a rule of dashes in the body alone", () => {
    expect(splitFrontMatter(page(MINIMUM, "Above\n\n---\n\nBelow\n"), FILE).body).toBe("Above\n\n---\n\nBelow\n");
  });

  it("reads a body that is empty", () => {
    expect(splitFrontMatter(`---\n${MINIMUM.join("\n")}\n---`, FILE).body).toBe("");
  });

  it("does not take a date as a Date, nor a title that looks like a number as one", () => {
    const { data } = splitFrontMatter(page(["title: '2026'", "summary: S", "date: 2026-12-31", "tags: []"]), FILE);
    expect(data).toMatchObject({ title: "2026", date: "2026-12-31" });
  });

  describe("fails, naming the file,", () => {
    it("on a body that begins with --- and never closes it", () => {
      expect(failure(`---\n${MINIMUM.join("\n")}\nBody\n`)).toBe(`${FILE}: the front matter starts with --- but is never closed by a second ---`);
    });

    it("on a file that does not begin with front matter", () => {
      expect(failure("# Title\n")).toBe(`${FILE}: must begin with front matter between two lines of ---`);
      expect(failure("\n---\ntitle: T\n---\n")).toBe(`${FILE}: must begin with front matter between two lines of ---`);
      expect(failure(" ---\ntitle: T\n---\n")).toBe(`${FILE}: must begin with front matter between two lines of ---`);
      expect(failure("----\ntitle: T\n---\n")).toBe(`${FILE}: must begin with front matter between two lines of ---`);
    });

    it("on front matter that is not YAML", () => {
      expect(failure(page(["title: [unclosed"]))).toMatch(new RegExp(`^${FILE}: the front matter is not valid YAML \\(.+\\)$`));
    });

    it("on front matter with nothing between the two fences", () => {
      expect(failure("---\n---\nBody\n")).toBe(`${FILE}: the front matter must be a list of keys, such as title: ...`);
    });

    it.each([["empty", []], ["a list", ["- a"]], ["one word", ["word"]]])("on front matter that is %s", (_what, lines) => {
      expect(failure(page(lines))).toBe(`${FILE}: the front matter must be a list of keys, such as title: ...`);
    });

    it.each([
      ["title", "a missing title", `${FILE}: title must be a sentence of text, found nothing`],
      ["summary", "a missing summary", `${FILE}: summary must be a sentence of text, found nothing`],
      ["date", "a missing date", `${FILE}: date must be a day written YYYY-MM-DD, found nothing`],
      ["tags", "missing tags", `${FILE}: tags must be a list of words, found nothing`],
    ])("on %s: %s", (key, _what, message) => {
      expect(failure(page(MINIMUM.filter((line) => !line.startsWith(`${key}:`))))).toBe(message);
    });

    it.each([
      ["title: ''", "title must be a sentence of text, found \"\""],
      ["title: 5", "title must be a sentence of text, found 5"],
      ["summary: ''", "summary must be a sentence of text, found \"\""],
      ["summary: [a]", 'summary must be a sentence of text, found ["a"]'],
    ])("on %s", (line, message) => {
      const key = line.split(":")[0]!;
      const lines = MINIMUM.map((l) => (l.startsWith(`${key}:`) ? line : l));
      expect(failure(page(lines))).toBe(`${FILE}: ${message}`);
    });

    it.each([
      "date: 10 January 2026",
      "date: 2026-1-10",
      "date: 10-01-2026",
      "date: 2026-01-10T09:00",
      "date: ' 2026-01-10'",
      "date: 2026-01-10x",
      "date: 2026-02-30",
      "date: 2026-13-01",
      "date: 2026-00-10",
      "date: 2026-01-00",
      "date: 20260110",
      "date: 2026",
      "date: [2026-01-10]",
      "date: 0050-01-10",
    ])("on %s", (line) => {
      const lines = MINIMUM.map((l) => (l.startsWith("date:") ? line : l));
      expect(failure(page(lines))).toMatch(new RegExp(`^${FILE}: date must be a day written YYYY-MM-DD, found `));
    });

    it("on a date that is a real day in a leap year, it does not fail", () => {
      const lines = MINIMUM.map((l) => (l.startsWith("date:") ? "date: 2028-02-29" : l));
      expect(splitFrontMatter(page(lines), FILE).data.date).toBe("2028-02-29");
    });

    it.each([
      ["tags: one", 'tags must be a list of words, found "one"'],
      ["tags: {a: 1}", 'tags must be a list of words, found {"a":1}'],
      ["tags: [a, 1]", 'tags must be a list of words, found ["a",1]'],
      ["tags: [a, '']", 'tags must be a list of words, found ["a",""]'],
    ])("on %s", (line, message) => {
      const lines = MINIMUM.map((l) => (l.startsWith("tags:") ? line : l));
      expect(failure(page(lines))).toBe(`${FILE}: ${message}`);
    });

    it.each([
      ["status: published"],
      ["prerequisites: [a]"],
      ["Title: Again"],
    ])("on a key the site does not know: %s", (line) => {
      expect(failure(page([...MINIMUM, line]))).toBe(
        `${FILE}: unknown key "${line.split(":")[0]}"; the keys are title, summary, date, tags, series, part and source`,
      );
    });

    it("on three unknown keys, listed with commas and an and", () => {
      expect(failure(page([...MINIMUM, "a: 1", "b: 2", "c: 3"]))).toBe(
        `${FILE}: unknown keys "a", "b" and "c"; the keys are title, summary, date, tags, series, part and source`,
      );
    });

    it("on every unknown key, not just the first", () => {
      expect(failure(page([...MINIMUM, "status: x", "series: s", "part: 1", "prerequisites: y"]))).toBe(
        `${FILE}: unknown keys "status" and "prerequisites"; the keys are title, summary, date, tags, series, part and source`,
      );
    });

    it("on a series without a part", () => {
      expect(failure(page([...MINIMUM, "series: lucene"]))).toBe(`${FILE}: series "lucene" needs a part number, and there is none`);
    });

    it("on a part without a series", () => {
      expect(failure(page([...MINIMUM, "part: 2"]))).toBe(`${FILE}: part 2 needs a series, and there is none`);
    });

    it.each([["0"], ["-1"], ["1.5"], ["'1'"], ["one"], ["[1]"]])("on part: %s", (part) => {
      expect(failure(page([...MINIMUM, "series: lucene", `part: ${part}`]))).toMatch(
        new RegExp(`^${FILE}: part must be a whole number, 1 or more, found `),
      );
    });

    it.each([
      ["a branch", "https://github.com/o/r/blob/main/x/"],
      ["a tag", "https://github.com/o/r/blob/v1.0/x/"],
      ["a short commit", `https://github.com/o/r/blob/${"a".repeat(39)}/x/`],
      ["a long commit", `https://github.com/o/r/blob/${"a".repeat(41)}/x/`],
      ["a commit in capitals", `https://github.com/o/r/blob/${"A".repeat(40)}/x/`],
      ["a file, not a folder", `https://github.com/o/r/blob/${"a".repeat(40)}/x/A.java`],
      ["no folder after the commit", `https://github.com/o/r/blob/${"a".repeat(40)}`],
      ["a tree, not a blob", `https://github.com/o/r/tree/${"a".repeat(40)}/x/`],
      ["another host", `https://gitlab.com/o/r/blob/${"a".repeat(40)}/x/`],
      ["plain http", `http://github.com/o/r/blob/${"a".repeat(40)}/x/`],
      ["no repository", `https://github.com/o/blob/${"a".repeat(40)}/x/`],
      ["a space", `https://github.com/o/r/blob/${"a".repeat(40)}/x y/`],
      ["text before the address", `see https://github.com/o/r/blob/${"a".repeat(40)}/x/`],
      ["a number", "5"],
      ["an empty value", "''"],
      ["a folder that climbs out with ..", `https://github.com/o/r/blob/${"a".repeat(40)}/x/../`],
      ["a folder named .", `https://github.com/o/r/blob/${"a".repeat(40)}/./x/`],
      ["a folder of three dots", `https://github.com/o/r/blob/${"a".repeat(40)}/.../`],
      ["a list holding a good address", `["https://github.com/o/r/blob/${"a".repeat(40)}/x/"]`],
    ])("on a source that is %s", (_what, source) => {
      expect(failure(page([...MINIMUM, `source: ${source}`]))).toMatch(
        new RegExp(
          `^${FILE}: source must be the address on GitHub of a folder at one commit, such as https://github\\.com/<owner>/<repo>/blob/<40-character commit>/<folder>/, found `,
        ),
      );
    });

    it.each([[""], ["''"], ["5"], ["Lucene"], ["a b"]])("on series: %s", (series) => {
      expect(failure(page([...MINIMUM, `series: ${series}`, "part: 1"]))).toMatch(
        new RegExp(`^${FILE}: series must be a slug in lower-case letters, digits and hyphens, found `),
      );
    });
  });
});
