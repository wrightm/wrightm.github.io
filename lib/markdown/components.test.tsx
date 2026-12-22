// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Figure } from "../../components/Figure";
import { Mermaid } from "../../components/Mermaid";
import { FIXTURE_GUIDES } from "../figures/load";
import { markdownComponents } from "./components";

describe("markdownComponents", () => {
  it("maps the two elements the remark plugins make, and nothing else", () => {
    const components = markdownComponents(FIXTURE_GUIDES);
    expect(Object.keys(components).sort()).toEqual(["Figure", "Mermaid"]);
    expect(components.Mermaid).toBe(Mermaid);
  });

  it("draws a Figure from the root it is given", () => {
    const { Figure: MarkdownFigure } = markdownComponents(FIXTURE_GUIDES) as {
      Figure: (props: { id: string; alt: string }) => React.ReactNode;
    };
    const props = { id: "example/first-part/put", alt: "five puts" };
    expect(renderToStaticMarkup(<MarkdownFigure {...props} />)).toBe(
      renderToStaticMarkup(<Figure {...props} root={FIXTURE_GUIDES} />),
    );
  });

  it("fails to draw a fixture figure from the site's content root", () => {
    const { Figure: MarkdownFigure } = markdownComponents("/nowhere") as {
      Figure: (props: { id: string; alt: string }) => React.ReactNode;
    };
    expect(() => renderToStaticMarkup(<MarkdownFigure id="example/first-part/put" alt="five puts" />)).toThrow(
      "no trace",
    );
  });

  it("prefixes a Figure's name when asked", () => {
    const { Figure: MarkdownFigure } = markdownComponents(FIXTURE_GUIDES, { figurePrefix: "part-" }) as {
      Figure: (props: { id: string; alt: string }) => React.ReactNode;
    };
    const props = { id: "example/first-part/put", alt: "five puts" };
    expect(renderToStaticMarkup(<MarkdownFigure {...props} />)).toBe(
      renderToStaticMarkup(<Figure {...props} root={FIXTURE_GUIDES} namePrefix="part-" />),
    );
  });

  it("moves each heading down the levels it is asked to, never below h6, keeping its props", () => {
    const components = markdownComponents(FIXTURE_GUIDES, { headingOffset: 1 }) as Record<
      string,
      (props: { id: string; children: string }) => React.ReactNode
    >;
    expect(Object.keys(components).sort()).toEqual(["Figure", "Mermaid", "h1", "h2", "h3", "h4", "h5", "h6"]);
    const drawn = ["h1", "h2", "h3", "h4", "h5", "h6"].map((tag) =>
      renderToStaticMarkup(<>{components[tag]!({ id: tag, children: "x" })}</>),
    );
    expect(drawn).toEqual([
      '<h2 id="h1">x</h2>',
      '<h3 id="h2">x</h3>',
      '<h4 id="h3">x</h4>',
      '<h5 id="h4">x</h5>',
      '<h6 id="h5">x</h6>',
      '<h6 id="h6">x</h6>',
    ]);
    const twice = markdownComponents(FIXTURE_GUIDES, { headingOffset: 2 }) as typeof components;
    expect(renderToStaticMarkup(<>{twice.h2!({ id: "a", children: "x" })}</>)).toBe('<h4 id="a">x</h4>');
  });

  it("leaves headings alone with an offset of 0", () => {
    expect(Object.keys(markdownComponents(FIXTURE_GUIDES, { headingOffset: 0 })).sort()).toEqual(["Figure", "Mermaid"]);
  });
});
