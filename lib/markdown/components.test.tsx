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
});
