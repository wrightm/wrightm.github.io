// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { dynamic, GET } from "./route";

describe("the feed route", () => {
  it("is exported statically", () => {
    expect(dynamic).toBe("force-static");
  });

  it("answers with the Atom feed of the real content: no guide yet, so no entry, dated the day the feed started", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/atom+xml; charset=utf-8");
    const doc = new DOMParser().parseFromString(await response.text(), "application/xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.documentElement.tagName).toBe("feed");
    expect(doc.getElementsByTagName("entry")).toHaveLength(0);
    expect(Array.from(doc.getElementsByTagName("updated"), (u) => u.textContent)).toEqual(["2026-12-19T00:00:00Z"]);
  });
});
