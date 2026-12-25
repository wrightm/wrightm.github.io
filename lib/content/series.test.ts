import { describe, expect, it } from "vitest";
import { tempDir, writeFiles } from "../../test/temp";
import { loadSeries } from "./series";

/** A content folder whose series.yaml holds `yaml`. */
const root = (yaml: string) => {
  const dir = tempDir("series");
  writeFiles(dir, { "series.yaml": yaml });
  return dir;
};
const failure = (yaml: string) => {
  try {
    loadSeries(root(yaml));
  } catch (error) {
    return (error as Error).message;
  }
  return "did not throw";
};
const ONE = "- slug: lucene\n  title: A title\n  summary: A summary.\n";

describe("loadSeries", () => {
  it("reads every series, in the order written", () => {
    const yaml = `${ONE}- slug: another\n  title: Another\n  summary: More.\n`;
    expect(loadSeries(root(yaml))).toEqual([
      { slug: "lucene", title: "A title", summary: "A summary." },
      { slug: "another", title: "Another", summary: "More." },
    ]);
  });

  it("reads an empty list", () => {
    expect(loadSeries(root("[]\n"))).toEqual([]);
  });

  it("names series.yaml when it is not there", () => {
    expect(() => loadSeries(tempDir("series-none"))).toThrow(/^series\.yaml: cannot be read \(.+\)$/);
  });

  it("fails, naming series.yaml, when it is not YAML", () => {
    expect(failure("- slug: [unclosed")).toMatch(/^series\.yaml: not valid YAML \(.+\)$/);
  });

  it.each([[""], ["title: x"], ["just text"], ["- a"], ["- [a]"], ["-"], ["- null"]])("fails on %j, which is not a list of series", (yaml) => {
    expect(failure(yaml)).toMatch(/^series\.yaml: /);
  });

  it("explains a file that is not a list", () => {
    expect(failure("title: x")).toBe("series.yaml: must be a list of series, each with a slug, a title and a summary");
  });

  it("explains an entry that is not a series", () => {
    expect(failure("- null")).toBe("series.yaml: entry 1 must have a slug, a title and a summary");
    expect(failure("- a")).toBe("series.yaml: entry 1 must have a slug, a title and a summary");
  });

  it.each(["slug", "title", "summary"])("fails on an entry with no %s, saying which entry", (key) => {
    const pairs = [["slug", "other"], ["title", "T"], ["summary", "S"]].filter(([k]) => k !== key);
    const second = pairs.map(([k, v], i) => `${i === 0 ? "- " : "  "}${k}: ${v}`).join("\n");
    expect(failure(`${ONE}${second}\n`)).toBe(`series.yaml: entry 2 needs a ${key}, written as text`);
  });

  it.each(["slug: ''", "title: ''", "summary: ''", "slug: 5", "title: [a]", "summary: 2"])("fails on %s", (line) => {
    const key = line.split(":")[0]!;
    const yaml = ONE.replace(new RegExp(`${key}: .*`), line);
    expect(failure(yaml)).toBe(`series.yaml: entry 1 needs a ${key}, written as text`);
  });

  it.each(["Lucene", "a b", "a_b", "-x ", "x/y"])("fails on the slug %j", (slug) => {
    expect(failure(`- slug: '${slug}'\n  title: T\n  summary: S\n`)).toBe(
      `series.yaml: the slug ${JSON.stringify(slug)} must be lower-case letters, digits and hyphens`,
    );
  });

  it("fails on a key it does not know", () => {
    expect(failure(`${ONE}  status: x\n`)).toBe('series.yaml: entry 1 has the unknown key "status"; the keys are slug, title and summary');
  });

  it("fails on a slug used twice", () => {
    expect(failure(`${ONE}${ONE}`)).toBe('series.yaml: the slug "lucene" is used by entries 1 and 2');
  });

  it("reads the committed series: Lucene, with a placeholder summary", () => {
    expect(loadSeries()).toEqual([
      { slug: "lucene", title: "The Definitive Guide to Lucene", summary: "How Lucene works, taken apart one structure at a time." },
    ]);
  });
});
