import { describe, expect, it } from "vitest";
import sitemap, { dynamic } from "./sitemap";

describe("the sitemap", () => {
  it("is exported statically", () => {
    expect(dynamic).toBe("force-static");
  });

  it("lists the pages of the real content: the home page, the guides, about and the Lucene series, as there is no guide yet, and not the kit", () => {
    expect(sitemap()).toEqual([
      { url: "https://wrightm.github.io/" },
      { url: "https://wrightm.github.io/guides/" },
      { url: "https://wrightm.github.io/about/" },
      { url: "https://wrightm.github.io/guides/lucene/" },
    ]);
  });
});
