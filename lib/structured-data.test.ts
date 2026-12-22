import { describe, expect, it } from "vitest";
import { FIXTURES, type Guide, loadLibrary } from "./content/guides";
import { articleJsonLd } from "./structured-data";

const library = loadLibrary(FIXTURES);
const part = library.all.find((g) => g.path === "example/first-part")!;
const alone = library.standalone[0]!;
const parse = (guide: Guide) => JSON.parse(articleJsonLd(guide, library)) as Record<string, unknown>;

describe("articleJsonLd", () => {
  it("describes a standalone guide as an Article by Michael, with its address and its share image", () => {
    expect(parse(alone)).toEqual({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "A guide that stands alone",
      description: alone.summary,
      datePublished: "2026-01-03",
      author: { "@type": "Person", name: "Michael Wright" },
      mainEntityOfPage: "https://wrightm.github.io/guides/alone/",
      image: "https://wrightm.github.io/og/alone/image.png",
    });
  });

  it("names the series a part belongs to, with its page", () => {
    expect(parse(part)).toMatchObject({
      headline: "The first part of the example series",
      mainEntityOfPage: "https://wrightm.github.io/guides/example/first-part/",
      image: "https://wrightm.github.io/og/example/first-part/image.png",
      isPartOf: { "@type": "CreativeWorkSeries", name: "An example series", url: "https://wrightm.github.io/guides/example/" },
    });
  });

  it("leaves isPartOf out for a guide in no series", () => {
    expect("isPartOf" in parse(alone)).toBe(false);
  });

  it("writes < as \\u003c, so that a title cannot close the script tag", () => {
    const hostile = { ...alone, title: "</script><script>alert(1)</script>", summary: "<b>" };
    const json = articleJsonLd(hostile, library);
    expect(json).not.toContain("<");
    expect(json).toContain("\\u003c/script>");
    expect(JSON.parse(json).headline).toBe("</script><script>alert(1)</script>");
    expect(JSON.parse(json).description).toBe("<b>");
  });
});
