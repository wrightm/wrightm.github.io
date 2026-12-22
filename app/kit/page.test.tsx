// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KIT_PARTS, kitId } from "../../lib/kit";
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

const BUILT = [
  "Header",
  "Kicker",
  "Figure frame",
  "Step caption",
  "Coloured term",
  "Margin note",
  "Code block",
  "Source excerpt",
  "Diagram",
];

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

  it("shows a three-step figure frame, named frame, whose stage shows the step's caption as text", () => {
    render(<Kit />);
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

  it("shows the hash table's two layouts after the frame: put in chains, then high-bits in a grid", () => {
    render(<Kit />);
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

  it("points the step caption at the figure above rather than drawing a second one", () => {
    render(<Kit />);
    const part = section("Step caption");
    expect(part.querySelector("figure")).toBeNull();
    expect(part.querySelector("p")!.textContent).toBe(
      "The step caption is the band under the stage in the figure above: the step's number, then what happened at that step. A screen reader announces it whenever the step changes.",
    );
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

  it("shows the six diagrams, each with its sentence before it and its key and text version after it", () => {
    render(<Kit />);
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
});
