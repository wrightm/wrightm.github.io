import { describe, expect, it } from "vitest";
import sitemap, { dynamic } from "./sitemap";

describe("the sitemap", () => {
  it("is exported statically", () => {
    expect(dynamic).toBe("force-static");
  });

  it("lists the pages of the real content: the home page, the guides, about, the Lucene series and the hash map guide with its date, and not the kit", () => {
    expect(sitemap()).toEqual([
      { url: "https://wrightm.github.io/" },
      { url: "https://wrightm.github.io/guides/" },
      { url: "https://wrightm.github.io/about/" },
      { url: "https://wrightm.github.io/guides/lucene/" },
      { url: "https://wrightm.github.io/guides/hash-map/", lastModified: "2026-11-18" },
    ]);
  });
});
