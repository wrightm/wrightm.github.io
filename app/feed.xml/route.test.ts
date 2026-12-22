// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { FEED_STARTED } from "../../lib/feed";
import { dynamic, GET } from "./route";

describe("the feed route", () => {
  it("is exported statically", () => {
    expect(dynamic).toBe("force-static");
  });

  it("answers with the Atom feed of the real content, which has no guide yet, dated by a fixed day", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/atom+xml; charset=utf-8");
    const doc = new DOMParser().parseFromString(await response.text(), "application/xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.getElementsByTagName("entry")).toHaveLength(0);
    expect(doc.getElementsByTagName("updated")[0]!.textContent).toBe(FEED_STARTED);
  });
});
