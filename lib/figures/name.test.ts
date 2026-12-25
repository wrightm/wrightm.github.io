import { describe, expect, it } from "vitest";
import { FIGURE_ID, FIGURE_IMAGE, isFigureName } from "./name";

describe("the figure name rule", () => {
  it.each(["put", "high-bits", "step-2", "0", "-"])("accepts %j", (name) => {
    expect(isFigureName(name)).toBe(true);
  });

  it.each(["", "Put", "put_all", "put.all", "put all", "püt", "put/all", " put", "put\n"])("rejects %j", (name) => {
    expect(isFigureName(name)).toBe(false);
  });

  it("takes one or more folders, then a name, each part by the same rule", () => {
    for (const id of ["hash-map/put", "hash-map/high-bits", "search/lucene/postings"]) expect(FIGURE_ID.test(id)).toBe(true);
    for (const id of ["put", "Hash-map/put", "hash-map/Put", "hash-map/", "/put", "hash-map//put", "x hash-map/put", "hash-map/put x", "../put", "hash-map/put\n"]) {
      expect(FIGURE_ID.test(id), id).toBe(false);
    }
  });

  it("finds the name in an image URL, with or without a folder or fragment", () => {
    expect(FIGURE_IMAGE.exec("animations/put.svg")?.[1]).toBe("put");
    expect(FIGURE_IMAGE.exec("../hashmap/animations/Put_All.svg#frame-2")?.[1]).toBe("Put_All");
    for (const url of ["animations/put.png", "my-animations/put.svg", "animations/a/put.svg", "animations/put.svgz"]) {
      expect(FIGURE_IMAGE.exec(url)).toBeNull();
    }
  });
});
