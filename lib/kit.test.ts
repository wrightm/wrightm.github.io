import { describe, expect, it } from "vitest";
import { KIT_PARTS, kitId } from "./kit";

describe("the kit's parts", () => {
  it("lists every building block of the site, in the order the kit shows them", () => {
    expect(KIT_PARTS).toEqual([
      "Header",
      "Kicker",
      "Figure frame",
      "Step caption",
      "Coloured term",
      "Margin note",
      "Code block",
      "Source excerpt",
      "Series card",
      "Series navigation",
      "Diagram",
      "A part page",
      "Homepage",
    ]);
  });
});

describe("a part's id", () => {
  it("is its name in lower case with hyphens, and starts with kit-", () => {
    expect(kitId("Coloured term")).toBe("kit-coloured-term");
    expect(kitId("Code block")).toBe("kit-code-block");
    expect(kitId("Header")).toBe("kit-header");
  });

  it("is different for every part", () => {
    expect(new Set(KIT_PARTS.map(kitId)).size).toBe(KIT_PARTS.length);
  });
});
