import { describe, expect, it } from "vitest";
import robots, { dynamic } from "./robots";

describe("robots.txt", () => {
  it("is exported statically", () => {
    expect(dynamic).toBe("force-static");
  });

  it("allows everything but the kit, and names the sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/kit/" },
      sitemap: "https://wrightm.github.io/sitemap.xml",
    });
  });
});
