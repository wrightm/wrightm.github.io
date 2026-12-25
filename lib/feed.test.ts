// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { FIXTURES, type Guide, type Library, loadLibrary } from "./content/guides";
import { atomFeed, FEED_STARTED, feedResponse } from "./feed";

const library = loadLibrary(FIXTURES);
const NONE: Library = { series: [], standalone: [], all: [], popular: [] };
const tricky: Guide = { ...library.all[0]!, title: 'Tom & "Jerry" <b>', summary: "It's <i>fine</i> & more", path: "tom", url: "/guides/tom/", date: "2026-03-01" };
const ATOM = "http://www.w3.org/2005/Atom";

/** The feed parsed as XML, failing on a parse error. */
function parse(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return doc;
}
const texts = (parent: Element | Document, tag: string) => Array.from(parent.getElementsByTagNameNS(ATOM, tag), (el) => el.textContent);
const entries = (doc: Document) => Array.from(doc.getElementsByTagNameNS(ATOM, "entry"));
const child = (parent: Element, tag: string) => Array.from(parent.children).find((el) => el.localName === tag)!;

describe("atomFeed", () => {
  it("is an Atom feed with an XML declaration, parsed as one", () => {
    const xml = atomFeed(library, "2026-12-19T00:00:00Z");
    expect(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">')).toBe(true);
    expect(xml.endsWith("</feed>\n")).toBe(true);
    const doc = parse(xml);
    expect(doc.documentElement.localName).toBe("feed");
    expect(doc.documentElement.namespaceURI).toBe(ATOM);
  });

  it("is titled for the site, with its description, its address and its own address", () => {
    const feed = parse(atomFeed(library, "2026-12-19T00:00:00Z")).documentElement;
    expect(child(feed, "title").textContent).toBe("Michael Wright");
    expect(child(feed, "subtitle").textContent).toBe("Guides you can step through, by Michael Wright.");
    expect(child(feed, "id").textContent).toBe("https://wrightm.github.io/");
    const links = Array.from(feed.children).filter((el) => el.localName === "link");
    expect(links.map((l) => [l.getAttribute("rel"), l.getAttribute("type"), l.getAttribute("href")])).toEqual([
      ["self", "application/atom+xml", "https://wrightm.github.io/feed.xml"],
      ["alternate", "text/html", "https://wrightm.github.io/"],
    ]);
    expect(child(child(feed, "author"), "name").textContent).toBe("Michael Wright");
  });

  it("escapes a title and a summary so that markup in them is text, and the feed still parses", () => {
    const xml = atomFeed({ ...NONE, all: [tricky] }, "2026-12-19T00:00:00Z");
    expect(xml).toContain("<title>Tom &amp; &quot;Jerry&quot; &lt;b&gt;</title>");
    expect(xml).toContain("<summary>It&apos;s &lt;i&gt;fine&lt;/i&gt; &amp; more</summary>");
    const [entry] = entries(parse(xml));
    expect(child(entry!, "title").textContent).toBe('Tom & "Jerry" <b>');
    expect(child(entry!, "summary").textContent).toBe("It's <i>fine</i> & more");
  });

  it("escapes an ampersand once, not twice", () => {
    const xml = atomFeed({ ...NONE, all: [{ ...tricky, title: "A &amp; B" }] }, "2026-12-19T00:00:00Z");
    expect(xml).toContain("<title>A &amp;amp; B</title>");
  });

  it("lists every guide, newest first, each with an absolute id and link, its dates and its summary", () => {
    const doc = parse(atomFeed(library, "2026-12-19T00:00:00Z"));
    const all = entries(doc);
    expect(all.map((e) => child(e, "title").textContent)).toEqual(library.all.map((g) => g.title));
    expect(all.map((e) => child(e, "id").textContent)).toEqual(library.all.map((g) => `https://wrightm.github.io${g.url}`));
    expect(all.map((e) => [child(e, "link").getAttribute("href"), child(e, "link").getAttribute("rel")])).toEqual(
      library.all.map((g) => [`https://wrightm.github.io${g.url}`, "alternate"]),
    );
    expect(all.map((e) => child(e, "published").textContent)).toEqual(library.all.map((g) => `${g.date}T00:00:00Z`));
    expect(all.map((e) => child(e, "updated").textContent)).toEqual(library.all.map((g) => `${g.date}T00:00:00Z`));
    expect(all.map((e) => child(e, "summary").textContent)).toEqual(library.all.map((g) => g.summary));
  });

  it("writes an entry as these lines, one to a line", () => {
    const xml = atomFeed({ ...NONE, all: [{ ...tricky, title: "T", summary: "S" }] }, "2026-12-19T00:00:00Z");
    expect(xml).toContain(
      [
        "  <entry>",
        "    <title>T</title>",
        "    <id>https://wrightm.github.io/guides/tom/</id>",
        '    <link rel="alternate" href="https://wrightm.github.io/guides/tom/"/>',
        "    <published>2026-03-01T00:00:00Z</published>",
        "    <updated>2026-03-01T00:00:00Z</updated>",
        "    <summary>S</summary>",
        "  </entry>",
      ].join("\n"),
    );
  });

  it("is updated when its newest guide was written, whatever the argument", () => {
    const feed = parse(atomFeed(library, "2026-12-19T00:00:00Z")).documentElement;
    expect(child(feed, "updated").textContent).toBe("2026-01-17T00:00:00Z");
    expect(texts(feed.ownerDocument, "updated")[0]).toBe("2026-01-17T00:00:00Z");
  });

  it("is updated when it is told to when there is no guide, and has no entry", () => {
    const doc = parse(atomFeed(NONE, "2026-12-19T00:00:00Z"));
    expect(child(doc.documentElement, "updated").textContent).toBe("2026-12-19T00:00:00Z");
    expect(entries(doc)).toHaveLength(0);
  });

  it("gives the same bytes for the same library and day", () => {
    expect(atomFeed(library, "2026-12-19T00:00:00Z")).toBe(atomFeed(library, "2026-12-19T00:00:00Z"));
  });
});

describe("feedResponse", () => {
  it("is the feed of the library, served as Atom in UTF-8", async () => {
    const response = feedResponse(library);
    expect(response.headers.get("content-type")).toBe("application/atom+xml; charset=utf-8");
    expect(await response.text()).toBe(atomFeed(library, FEED_STARTED));
  });

  it("is dated, when there are no guides, by a day that does not change between builds", async () => {
    expect(FEED_STARTED).toBe("2026-12-19T00:00:00Z");
    const doc = parse(await feedResponse(NONE).text());
    expect(child(doc.documentElement, "updated").textContent).toBe(FEED_STARTED);
  });
});
