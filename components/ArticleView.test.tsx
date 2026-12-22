// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { FIXTURES, loadLibrary } from "../lib/content/guides";
import { mistakeLink } from "../lib/content/routes";
import { FIXTURE_GUIDES } from "../lib/figures/load";
import { ArticleView } from "./ArticleView";

afterEach(cleanup);

const library = loadLibrary(FIXTURES);
const at = (path: string) => library.all.find((g) => g.path === path)!;
const first = at("example/first-part");

type Props = Partial<Parameters<typeof ArticleView>[0]>;
const element = (props: Props) => ArticleView({ guide: first, library, root: FIXTURE_GUIDES, ...props });

async function view(props: Props = {}) {
  return render(await element(props));
}

/** The view as the server writes it, parsed as a browser would read it, noscript contents and all. */
async function served(props: Props = {}) {
  const markup = renderToStaticMarkup(await element(props));
  return new DOMParser().parseFromString(`<body>${markup}</body>`, "text/html").body;
}

describe("ArticleView", () => {
  it("is an article: a head with the kicker, the title and the meta line, then the body, the parts and the foot", async () => {
    const { container } = await view();
    const article = container.firstElementChild!;
    expect(article.tagName).toBe("ARTICLE");
    // No hand-written class: a page of its own is marked by nothing.
    expect(article.getAttribute("class")).toBeNull();
    expect(article.hasAttribute("data-nested")).toBe(false);
    expect(Array.from(article.children, (el) => `${el.tagName}.${el.className}`)).toEqual([
      "HEADER.art-head",
      "DIV.prose",
      "NAV.series-nav",
      "FOOTER.art-foot",
    ]);
    const head = article.querySelector("header")!;
    expect(Array.from(head.children, (el) => `${el.tagName}.${el.className}`)).toEqual(["P.kicker", "H1.", "P.meta"]);
  });

  it("has the title as its one h1, under the kicker, with the meta line", async () => {
    await view();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "The first part of the example series",
    ]);
    expect(document.querySelector(".kicker")!.textContent).toBe("An example series · Part 1");
    expect(document.querySelector(".meta")!.textContent).toBe("Michael Wright · 1 minute read · 1 figure to step through");
  });

  it("renders the body from Markdown, with its figure read from the root it is given", async () => {
    await view();
    const prose = document.querySelector(".prose")!;
    expect(Array.from(prose.querySelectorAll("h2"), (h) => h.textContent)).toEqual(["A figure", "Some prose"]);
    // The prose names the controls a figure really has: Back and Next, no Play.
    expect(prose.querySelectorAll("p")[1]!.textContent).toBe(
      "The figure below puts three keys into a hash table. Press Next to step through it, or read the caption under each step.",
    );
    expect(prose.querySelector("p")!.textContent).toBe(
      "This is a fixture, used by the tests and the kit page, and it is never published.",
    );
    const figure = within(prose as HTMLElement).getByRole("figure");
    expect(figure.id).toBe("put");
    expect((await served()).querySelector(".prose noscript img")!.getAttribute("src")).toBe(
      "/figures/example/first-part/put.svg",
    );
  });

  it("ends a part with the series navigation: on part 1, Next to part 2", async () => {
    await view();
    const nav = screen.getByRole("navigation", { name: "Parts of this series" });
    expect(within(nav).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Next The second part of the example series", "/guides/example/second-part/"],
    ]);
  });

  it("on the last part, Previous to part 1", async () => {
    await view({ guide: at("example/second-part") });
    const nav = screen.getByRole("navigation", { name: "Parts of this series" });
    expect(within(nav).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Previous The first part of the example series", "/guides/example/first-part/"],
    ]);
  });

  it("links the parts where the caller says", async () => {
    await view({ hrefOf: () => "#elsewhere" });
    expect(within(screen.getByRole("navigation")).getByRole("link").getAttribute("href")).toBe("#elsewhere");
  });

  it("ends with a link to report a mistake, titled for the guide", async () => {
    const { container } = await view();
    const foot = container.querySelector("footer")!;
    const link = within(foot).getByRole("link", { name: "Spotted a mistake? Tell me." });
    expect(link.getAttribute("href")).toBe(mistakeLink(first));
    expect(link.parentElement!.tagName).toBe("P");
  });

  it("for a guide in no series has the kicker Guide and no navigation", async () => {
    await view({ guide: at("alone") });
    expect(document.querySelector(".kicker")!.textContent).toBe("Guide");
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("A guide that stands alone");
  });

  it("inside another page takes an h2 for its title and moves every heading of the body down a level", async () => {
    const { container } = await view({ heading: "h2" });
    expect(screen.queryAllByRole("heading", { level: 1 })).toEqual([]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "The first part of the example series",
    ]);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => [h.textContent, h.id])).toEqual([
      ["A figure", "a-figure"],
      ["Some prose", "some-prose"],
    ]);
    // The nesting is carried as data-nested, which the CSS selects on to size the moved headings.
    expect(container.firstElementChild!.getAttribute("class")).toBeNull();
    expect(container.firstElementChild!.getAttribute("data-nested")).toBe("");
  });

  it("resolves a relative link in the body against the guide's source, its folder on GitHub", async () => {
    const source = `https://github.com/o/r/blob/${"a".repeat(40)}/x/y/`;
    await view({ guide: { ...at("alone"), source, body: "See [the map](Map.java) and [the notes](../notes.md).\n" } });
    expect(Array.from(document.querySelectorAll(".prose a"), (a) => a.getAttribute("href"))).toEqual([
      `https://github.com/o/r/blob/${"a".repeat(40)}/x/y/Map.java`,
      `https://github.com/o/r/blob/${"a".repeat(40)}/x/notes.md`,
    ]);
  });

  it("fails on a relative link in a guide with no source, naming the guide", async () => {
    await expect(element({ guide: { ...at("alone"), body: "See [the map](Map.java).\n" } })).rejects.toThrow(
      'alone: the relative link "Map.java" has no GitHub base to resolve it against',
    );
  });

  it("prefixes its figures' names when asked, so they cannot clash with another figure on the page", async () => {
    await view({ figurePrefix: "part-" });
    expect(screen.getByRole("figure").id).toBe("part-put");
    const body = await served({ figurePrefix: "part-" });
    expect(Array.from(body.querySelectorAll("noscript li"), (li) => li.id).slice(0, 2)).toEqual(["part-put-1", "part-put-2"]);
    expect(body.querySelector("noscript img")!.getAttribute("src")).toBe("/figures/example/first-part/put.svg");
  });
});
