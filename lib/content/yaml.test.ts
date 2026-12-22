import path from "node:path";
import { describe, expect, it } from "vitest";
import { tempDir, writeFiles } from "../../test/temp";
import { CONTENT_ROOT, firstLine, readYaml } from "./yaml";

describe("CONTENT_ROOT", () => {
  it("is the site's content folder, where the build runs", () => {
    expect(CONTENT_ROOT).toBe(path.join(path.resolve(import.meta.dirname, "..", ".."), "content"));
  });
});

describe("firstLine", () => {
  it("keeps the first line of a message and drops the rest", () => {
    expect(firstLine(new Error("one\ntwo\nthree"))).toBe("one");
    expect(firstLine(new Error("only"))).toBe("only");
  });
});

describe("readYaml", () => {
  it("reads a YAML file of a folder", () => {
    const dir = tempDir("yaml");
    writeFiles(dir, { "a.yaml": "- 1\n- two\n" });
    expect(readYaml(dir, "a.yaml")).toEqual([1, "two"]);
  });

  it("reads an empty file as null", () => {
    const dir = tempDir("yaml");
    writeFiles(dir, { "a.yaml": "" });
    expect(readYaml(dir, "a.yaml")).toBeNull();
  });

  it("names the file when it cannot be read", () => {
    expect(() => readYaml(tempDir("yaml"), "a.yaml")).toThrow(/^a\.yaml: cannot be read \(.*ENOENT.*\)$/);
  });

  it("names the file when it is not YAML", () => {
    const dir = tempDir("yaml");
    writeFiles(dir, { "a.yaml": "- [unclosed" });
    expect(() => readYaml(dir, "a.yaml")).toThrow(/^a\.yaml: not valid YAML \([^\n]+\)$/);
  });
});
