import path from "node:path";
import { describe, expect, it } from "vitest";
import { posix } from "./posix";

describe("posix", () => {
  it("joins a path's parts with /", () => {
    expect(posix(["a", "b", "c.md"].join(path.sep))).toBe("a/b/c.md");
    expect(posix("c.md")).toBe("c.md");
  });
});
