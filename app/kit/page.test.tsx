// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FIXTURE_GUIDES } from "../../lib/figures/load";
import { KIT_MARKDOWN, KIT_PARTS, kitId } from "../../lib/kit";
import { renderMarkdown } from "../../lib/markdown/render";
import { INVENTED, KIT_DIAGRAMS, readDiagram } from "../../lib/kit-diagrams";
import Kit, { metadata } from "./page";

// Mermaid draws in a browser; here a stand-in shows which chart each diagram was given.
vi.mock("../../components/Mermaid", () => ({
  Mermaid: ({ chart }: { chart: string }) => <pre data-testid="mermaid">{chart}</pre>,
}));

// Pressing Next in the kit's frame writes its address; clear it, so the next render starts at step 1.
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

/** The markup renderMarkdown gives a Markdown body, read back as the browser would, to compare with the page's. */
async function asAGuide(markdown: string): Promise<string> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup(await renderMarkdown(markdown, { path: "kit", root: FIXTURE_GUIDES }));
  return div.innerHTML;
}

function section(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

describe("the kit page", () => {
  it("is titled Kit and has that as its one h1, in the text column", async () => {
    expect(metadata.title).toBe("Kit");
    render(await Kit());
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Kit"]);
    expect(screen.getByRole("main").className).toBe("wrap");
  });

  it("asks search engines not to index it", () => {
    expect(metadata.robots).toEqual({ index: false });
  });

  it("has an h2 for every part in the list, in the list's order, and no other part", async () => {
    render(await Kit());
    const main = screen.getByRole("main");
    const names = Array.from(main.querySelectorAll(":scope > section > h2"), (h) => h.textContent!);
    expect(names).toEqual([...KIT_PARTS]);
    // The only other h2 is the title of the part shown on the page, a level under the kit's own h1.
    const others = screen.getAllByRole("heading", { level: 2 }).filter((h) => !names.includes(h.textContent!));
    expect(others.map((h) => h.textContent)).toEqual(["The first part of the example series"]);
  });

  it("gives each part a section named by its heading", async () => {
    render(await Kit());
    for (const name of KIT_PARTS) {
      // The section's own heading, not the h2 of the part shown in the last section.
      const heading = section(name).querySelector(":scope > h2")!;
      expect(heading.id).toBe(kitId(name));
      expect(section(name).getAttribute("aria-labelledby")).toBe(kitId(name));
    }
  });

  it("shows the homepage a level down, built from the fixtures, with its figure named home-put and every link a jump within the kit", async () => {
    render(await Kit());
    const home = section("Homepage");
    expect(home.querySelector("[data-nested]")).not.toBeNull();
    expect(within(home).queryAllByRole("heading", { level: 1 })).toHaveLength(0);
    expect(within(home).getByRole("heading", { level: 3, name: "The first part of the example series" })).toBeTruthy();
    expect(within(home).getByRole("region", { name: "Latest guide" }).querySelector("figure[data-figure]")!.id).toBe("home-put");
    expect(within(home).getByRole("region", { name: "Popular on LinkedIn" })).toBeTruthy();
    expect(within(home).getByRole("region", { name: "Series" })).toBeTruthy();
    const hrefs = Array.from(home.querySelectorAll("a"), (a) => a.getAttribute("href")!);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href).toBe("#kit-a-part-page");
  });

  it("points at the header above rather than rendering a second site navigation", async () => {
    render(await Kit());
    expect(screen.queryByRole("navigation", { name: "Site" })).toBeNull();
    expect(section("Header").textContent).toMatch(/top of this page/);
  });

  it("shows a three-step figure frame, named frame, whose stage shows the step's caption as text", async () => {
    render(await Kit());
    const part = section("Figure frame");
    const figure = within(part).getByRole("figure", { name: "Figure: The figure frame" });
    expect(figure.id).toBe("frame");
    expect(figure.getAttribute("data-figure")).toBe("");
    expect(figure.getAttribute("data-steps")).toBe("3");
    expect(figure.getAttribute("aria-label")).toBe("Figure: The figure frame");
    const stage = figure.querySelector(".stage")!;
    const live = figure.querySelector("[aria-live]")!;
    const seen: string[] = [];
    for (let step = 1; step <= 3; step++) {
      expect(live.querySelector("b")!.textContent).toBe(`Step ${step} of 3`);
      expect(stage.textContent).toBe(live.textContent!.replace(/^Step \d of 3/, ""));
      expect(stage.querySelector("p")!.textContent).toBe(stage.textContent);
      seen.push(stage.textContent!);
      fireEvent.click(within(figure).getByRole("button", { name: "Next" }));
    }
    expect(seen).toEqual([
      "The stage holds the drawing for one step. Here it shows the step's caption as text.",
      "Next and Back move one step, and so do the arrow keys while the figure has focus.",
      "This is the last step, so Next is switched off. Back still works.",
    ]);
  });

  it("shows the hash table's two layouts after the frame: put in chains, then high-bits in a grid", async () => {
    render(await Kit());
    const part = section("Figure frame");
    const figures = Array.from(part.querySelectorAll("figure"));
    expect(figures.map((f) => [f.id, f.getAttribute("data-steps"), f.getAttribute("aria-label")])).toEqual([
      ["frame", "3", "Figure: The figure frame"],
      ["put", "13", "Figure: Five puts into an eight-bucket table"],
      ["high-bits", "32", "Figure: Whole-number floats with and without spreading"],
    ]);
    for (const figure of figures.slice(1)) {
      expect(figure.parentElement!.hasAttribute("data-figure-player")).toBe(true);
      expect(figure.querySelector('svg[role="img"]')).not.toBeNull();
    }
    expect(figures[1]!.querySelector('svg[role="img"]')!.textContent).not.toContain("longest");
    expect(figures[2]!.querySelector('svg[role="img"]')!.textContent).toContain("longest");
  });

  it("draws the hash table's figures from the kit's own copies under the fixtures, not from a guide", async () => {
    const markup = renderToStaticMarkup(await Kit());
    const body = new DOMParser().parseFromString(`<body>${markup}</body>`, "text/html").body;
    expect(Array.from(body.querySelectorAll("noscript img"), (img) => img.getAttribute("src"))).toEqual([
      "/figures/hash-table/put.svg",
      "/figures/hash-table/high-bits.svg",
      "/figures/example/first-part/put.svg",
      "/figures/example/first-part/put.svg",
    ]);
  });

  it("points the step caption at the figure above rather than drawing a second one", async () => {
    render(await Kit());
    const part = section("Step caption");
    expect(part.querySelector("figure")).toBeNull();
    expect(part.querySelector("p")!.textContent).toBe(
      "The step caption is the band under the stage in the figure above: the step's number, then what happened at that step. A screen reader announces it whenever the step changes.",
    );
  });

  it("shows a kicker", async () => {
    render(await Kit());
    expect(section("Kicker").querySelector("p.kicker")?.textContent).toBeTruthy();
  });

  it("shows all six term colours, once each, in order", async () => {
    render(await Kit());
    const terms = Array.from(section("Coloured term").querySelectorAll("span.term"));
    expect(terms.map((t) => t.getAttribute("data-colour"))).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(section("Coloured term").querySelector("p")?.textContent).toBe(
      "term segment posting list analyser score shard",
    );
  });

  it("shows a margin note inside a with-note block beside its paragraph", async () => {
    render(await Kit());
    const note = within(section("Margin note")).getByRole("complementary");
    expect(note.className).toBe("note");
    expect(note.parentElement?.className).toBe("with-note");
    expect(note.parentElement?.querySelector("p")).not.toBeNull();
  });

  it("shows a code block and a table as a guide renders them, each a named region reached by Tab", async () => {
    render(await Kit());
    const code = section("Code block");
    expect(code.querySelector(".prose")!.innerHTML).toBe(await asAGuide(KIT_MARKDOWN["Code block"]!));
    expect(code.querySelector("pre[data-scroll=code] code")?.textContent).toBeTruthy();
    expect(within(code).getByRole("region", { name: "Code block: java" }).tagName).toBe("PRE");
    const table = within(within(code).getByRole("region", { name: "Table: Operation, Cost" })).getByRole("table");
    expect(within(table).getAllByRole("columnheader").length).toBeGreaterThan(1);
    expect(within(table).getAllByRole("row").length).toBeGreaterThan(1);
    // Code in a table stays on one line, so the kit has some for the browser tests to measure.
    expect(Array.from(table.querySelectorAll("td code"), (c) => c.textContent)).toEqual(["hash & (table.length - 1)"]);
  });

  it("shows a bulleted list with a numbered list inside it, and a numbered list, as a guide renders them", async () => {
    render(await Kit());
    const part = section("List");
    expect(part.querySelector(".prose")!.innerHTML).toBe(await asAGuide(KIT_MARKDOWN.List!));
    expect(Array.from(part.querySelectorAll(".prose ul, .prose ol"), (list) => [list.tagName, list.parentElement!.tagName])).toEqual([
      ["UL", "DIV"],
      ["OL", "LI"],
      ["OL", "DIV"],
    ]);
  });

  it("shows two hidden answers as a guide renders them: closed blocks one after the other, the first after the experiment it answers, holding a table", async () => {
    render(await Kit());
    const part = section("Hidden answer");
    expect(KIT_PARTS.indexOf("Hidden answer")).toBe(KIT_PARTS.indexOf("List") + 1);
    const prose = part.querySelector(":scope > .prose")!;
    expect(prose.innerHTML).toBe(await asAGuide(KIT_MARKDOWN["Hidden answer"]!));
    const details = prose.querySelectorAll("details");
    expect(details).toHaveLength(2);
    expect(Array.from(details, (block) => block.open)).toEqual([false, false]);
    expect(details[0]!.previousElementSibling!.textContent).toMatch(/^The experiment\. /);
    expect(details[0]!.nextElementSibling).toBe(details[1]);
    expect(details[0]!.querySelector(":scope > summary")!.textContent).toMatch(/^Before you look: .+\?$/);
    expect(details[1]!.querySelector(":scope > summary")!.textContent).toMatch(/^Why .+\?$/);
    expect(details[0]!.querySelector(':scope > [data-scroll="table"] > table')).not.toBeNull();
    expect(details[0]!.querySelector(":scope > pre[data-scroll=code]")).not.toBeNull();
  });

  it("shows a source excerpt with one current line, and the placeholder for a step with none", async () => {
    render(await Kit());
    const part = section("Source excerpt");
    expect(part.querySelectorAll("pre.excerpt-code [data-current]")).toHaveLength(1);
    expect(part.querySelectorAll("pre.excerpt-code code > span")).toHaveLength(7);
    expect(part.querySelector(".excerpt-empty")).not.toBeNull();
  });

  it("shows the excerpt's file, its line and its seven lines of Java in order", async () => {
    render(await Kit());
    const part = section("Source excerpt");
    expect(part.querySelector(".excerpt-file")?.textContent).toBe("HashMap.java, line 628");
    const rows = Array.from(part.querySelectorAll("pre.excerpt-code code > span"));
    expect(rows.map((row) => row.querySelector(".excerpt-number")?.textContent)).toEqual([
      "625",
      "626",
      "627",
      "628",
      "629",
      "630",
      "631",
    ]);
    expect(rows.map((row) => row.lastChild?.textContent)).toEqual([
      "    final Node<K,V>[] resize() {",
      "        Node<K,V>[] oldTab = table;",
      "        int oldCap = (oldTab == null) ? 0 : oldTab.length;",
      "        int oldThr = threshold;",
      "        int newCap, newThr = 0;",
      "        if (oldCap > 0) {",
      "            newCap = oldCap << 1;",
    ]);
    expect(rows[3]!.hasAttribute("data-current")).toBe(true);
    expect(part.querySelector("p:not(.excerpt-file)")?.textContent).toBe(
      "With no line for a step, the excerpt keeps its height and says so.",
    );
  });

  it("shows the six diagrams, each with its sentence before it and its key and text version after it", async () => {
    render(await Kit());
    const part = section("Diagram");
    expect(part.querySelector(":scope > p")!.textContent).toBe(INVENTED);
    const charts = within(part).getAllByTestId("mermaid");
    expect(charts.map((c) => c.textContent)).toEqual(KIT_DIAGRAMS.map((d) => readDiagram(d.name)));
    KIT_DIAGRAMS.forEach((d, i) => {
      const chart = charts[i]!;
      expect(chart.previousElementSibling!.textContent).toBe(d.before);
      expect(chart.nextElementSibling!.textContent).toBe(`Key: ${d.key}`);
      expect(chart.nextElementSibling!.querySelector("strong")!.textContent).toBe("Key:");
      expect(chart.nextElementSibling!.nextElementSibling!.textContent).toBe(`In words: ${d.words}`);
      expect(chart.nextElementSibling!.nextElementSibling!.querySelector("strong")!.textContent).toBe("In words:");
    });
  });

  it("shows a series card before its first part, and one with parts, each linking within the page", async () => {
    render(await Kit());
    const part = section("Series card");
    const grid = part.querySelector(":scope > .series-grid")!;
    const cards = Array.from(grid.children) as HTMLElement[];
    expect(cards.map((c) => c.className)).toEqual(["series-card", "series-card"]);
    expect(cards.map((c) => [c.querySelector("h3")!.textContent, c.querySelector("p")!.textContent])).toEqual([
      ["A series still to come", "In progress, first part coming"],
      ["An example series", "2 parts published · in progress"],
    ]);
    expect(cards.map((c) => c.querySelector("a")!.getAttribute("href"))).toEqual(["#kit-series-card", "#kit-a-part-page"]);
  });

  it("shows the series navigation of the first part and of the last, each linking within the page", async () => {
    render(await Kit());
    const navs = within(section("Series navigation")).getAllByRole("navigation", { name: "Parts of this series" });
    expect(
      navs.map((nav) => within(nav).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])),
    ).toEqual([
      [["Next The second part of the example series", "#kit-a-part-page"]],
      [["Previous The first part of the example series", "#kit-a-part-page"]],
    ]);
  });

  it("ends with the fixture's first part as a guide page shows it, a level down, its figure renamed", async () => {
    render(await Kit());
    const part = section("A part page");
    const article = part.querySelector(":scope > article")!;
    expect(article.getAttribute("class")).toBeNull();
    expect(article.getAttribute("data-nested")).toBe("");
    expect(article.querySelector(".kicker")!.textContent).toBe("An example series · Part 1");
    expect(within(article as HTMLElement).getByRole("heading", { level: 2 }).textContent).toBe(
      "The first part of the example series",
    );
    expect(Array.from(article.querySelectorAll(".prose h3"), (h) => h.textContent)).toEqual(["A figure", "Some prose"]);
    expect(within(article as HTMLElement).queryAllByRole("heading", { level: 1 })).toEqual([]);
    expect(article.querySelector(".meta")!.textContent).toBe("Michael Wright · 1 minute read · 1 figure to step through");
    const figure = within(article as HTMLElement).getByRole("figure");
    expect(figure.id).toBe("part-put");
    const nav = within(article as HTMLElement).getByRole("navigation", { name: "Parts of this series" });
    expect(within(nav).getByRole("link").getAttribute("href")).toBe("#kit-a-part-page");
    expect(within(article as HTMLElement).getByRole("link", { name: "Spotted a mistake? Tell me." })).toBeTruthy();
  });

  it("gives every element on the page an id of its own, the ones in noscript included", async () => {
    const markup = renderToStaticMarkup(await Kit());
    const body = new DOMParser().parseFromString(`<body>${markup}</body>`, "text/html").body;
    const ids = Array.from(body.querySelectorAll("[id]"), (el) => el.id);
    expect(ids).toContain("put-1");
    expect(ids).toContain("part-put-1");
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
});
