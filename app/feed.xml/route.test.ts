// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { dynamic, GET } from "./route";

describe("the feed route", () => {
  it("is exported statically", () => {
    expect(dynamic).toBe("force-static");
  });

  it("answers with the Atom feed of the real content: the hash map guide, which dates the feed", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/atom+xml; charset=utf-8");
    const doc = new DOMParser().parseFromString(await response.text(), "application/xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    const entries = Array.from(doc.getElementsByTagName("entry"));
    expect(entries.map((e) => e.getElementsByTagName("title")[0]!.textContent)).toEqual([
      "Hash map: from a list of pairs to java.util.HashMap",
    ]);
    expect(entries[0]!.getElementsByTagName("id")[0]!.textContent).toBe("https://wrightm.github.io/guides/hash-map/");
    expect(doc.documentElement.getElementsByTagName("updated")[0]!.textContent).toBe("2026-11-18T00:00:00Z");
  });
});
