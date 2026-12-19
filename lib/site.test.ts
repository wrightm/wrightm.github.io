import { describe, expect, it } from "vitest";
import { absolute, GITHUB, HOST, LINKEDIN, SITE_NAME } from "./site";

describe("site", () => {
  it("names the site after Michael", () => {
    expect(SITE_NAME).toBe("Michael Wright");
  });

  it("is served from the root of wrightm.github.io", () => {
    expect(HOST).toBe("https://wrightm.github.io");
  });

  it("links to Michael's GitHub and LinkedIn", () => {
    expect(GITHUB).toBe("https://github.com/wrightm");
    expect(LINKEDIN).toBe("https://www.linkedin.com/in/drmwright");
  });

  it.each([
    ["/", "https://wrightm.github.io/"],
    ["/guides/hash-map/", "https://wrightm.github.io/guides/hash-map/"],
    ["/figures/hash-map/put.svg", "https://wrightm.github.io/figures/hash-map/put.svg"],
    ["guides/", "https://wrightm.github.io/guides/"],
  ])("makes %s the absolute address %s", (path, url) => {
    expect(absolute(path)).toBe(url);
  });
});
