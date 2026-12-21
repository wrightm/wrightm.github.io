// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { KIT_PARTS, kitId } from "../../lib/kit";
import Kit, { metadata } from "./page";

afterEach(cleanup);

const BUILT = ["Header", "Kicker", "Coloured term", "Margin note", "Code block", "Source excerpt"];

function section(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

describe("the kit page", () => {
  it("is titled Kit and has that as its one h1, in the text column", () => {
    expect(metadata.title).toBe("Kit");
    render(<Kit />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Kit"]);
    expect(screen.getByRole("main").className).toBe("wrap");
  });

  it("has an h2 for each part built so far, each a name from the list, in the list's order", () => {
    render(<Kit />);
    const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent!);
    expect(names).toEqual(BUILT);
    expect(names).toEqual(KIT_PARTS.filter((part) => names.includes(part)));
  });

  it("gives each part a section named by its heading", () => {
    render(<Kit />);
    for (const name of BUILT) {
      const heading = within(section(name)).getByRole("heading", { level: 2 });
      expect(heading.id).toBe(kitId(name));
      expect(section(name).getAttribute("aria-labelledby")).toBe(kitId(name));
    }
  });

  it("points at the header above rather than rendering a second site navigation", () => {
    render(<Kit />);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(section("Header").textContent).toMatch(/top of this page/);
  });

  it("shows a kicker", () => {
    render(<Kit />);
    expect(section("Kicker").querySelector("p.kicker")?.textContent).toBeTruthy();
  });

  it("shows all six term colours, once each, in order", () => {
    render(<Kit />);
    const terms = Array.from(section("Coloured term").querySelectorAll("span.term"));
    expect(terms.map((t) => t.getAttribute("data-colour"))).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(section("Coloured term").querySelector("p")?.textContent).toBe(
      "term segment posting list analyser score shard",
    );
  });

  it("shows a margin note inside a with-note block beside its paragraph", () => {
    render(<Kit />);
    const note = within(section("Margin note")).getByRole("complementary");
    expect(note.className).toBe("note");
    expect(note.parentElement?.className).toBe("with-note");
    expect(note.parentElement?.querySelector("p")).not.toBeNull();
  });

  it("shows a code block and a table", () => {
    render(<Kit />);
    const code = section("Code block");
    expect(code.querySelector("pre code")?.textContent).toBeTruthy();
    expect(within(code).getByRole("table")).toBeTruthy();
    expect(within(code).getAllByRole("columnheader").length).toBeGreaterThan(1);
    expect(within(code).getAllByRole("row").length).toBeGreaterThan(1);
  });

  it("shows a source excerpt with one current line, and the placeholder for a step with none", () => {
    render(<Kit />);
    const part = section("Source excerpt");
    expect(part.querySelectorAll("pre.excerpt-code [data-current]")).toHaveLength(1);
    expect(part.querySelectorAll("pre.excerpt-code code > span")).toHaveLength(7);
    expect(part.querySelector(".excerpt-empty")).not.toBeNull();
  });

  it("shows the excerpt's file, its line and its seven lines of Java in order", () => {
    render(<Kit />);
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
});
