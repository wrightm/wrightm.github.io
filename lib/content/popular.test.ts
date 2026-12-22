import { describe, expect, it } from "vitest";
import { tempDir, writeFiles } from "../../test/temp";
import { loadPopular } from "./popular";

const root = (yaml: string) => {
  const dir = tempDir("popular");
  writeFiles(dir, { "popular.yaml": yaml });
  return dir;
};
const failure = (yaml: string) => {
  try {
    loadPopular(root(yaml));
  } catch (error) {
    return (error as Error).message;
  }
  return "did not throw";
};

describe("loadPopular", () => {
  it("reads the guides named, in the order written", () => {
    expect(loadPopular(root("# The most read.\n- hash-map\n- example/first-part\n"))).toEqual(["hash-map", "example/first-part"]);
  });

  it("reads an empty list", () => {
    expect(loadPopular(root("[]\n"))).toEqual([]);
  });

  it("names popular.yaml when it is not there", () => {
    expect(() => loadPopular(tempDir("popular-none"))).toThrow(/^popular\.yaml: cannot be read \(.+\)$/);
  });

  it("fails on YAML that is not valid", () => {
    expect(failure("- [unclosed")).toMatch(/^popular\.yaml: not valid YAML \(.+\)$/);
  });

  it.each([[""], ["a: b"], ["text"]])("fails on %j, which is not a list", (yaml) => {
    expect(failure(yaml)).toBe("popular.yaml: must be a list of guide paths, such as hash-map");
  });

  it.each([["- 5"], ["- ''"], ["- [a]"], ["- a\n- ''"]])("fails on an entry that is not a path: %j", (yaml) => {
    expect(failure(yaml)).toMatch(/^popular\.yaml: entry \d must be a guide path, such as hash-map, found /);
  });

  it("says which entry is wrong", () => {
    expect(failure("- a\n- 7")).toBe("popular.yaml: entry 2 must be a guide path, such as hash-map, found 7");
  });

  it("fails on a guide named twice", () => {
    expect(failure("- a\n- b\n- a")).toBe('popular.yaml: "a" is listed twice, as entries 1 and 3');
  });

  it("reads the committed list: empty, until Michael names the guides to put first", () => {
    expect(loadPopular()).toEqual([]);
  });
});
