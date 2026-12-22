// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { MERMAID_CONFIG } from "../lib/mermaid-theme";

const CHART = "graph TD; A-->B";
const SOURCE = '<pre class="mermaid-source" role="region" aria-label="Diagram source" tabindex="0">graph TD; A--&gt;B</pre>';
const FAILED = '<pre class="mermaid-source" role="region" aria-label="Diagram source" tabindex="0" data-mermaid="failed">graph TD; A--&gt;B</pre>';

/** A stand-in for Mermaid that draws an SVG carrying the id it is given. */
function fakeMermaid({ parses = true as boolean | "throws", renders = true } = {}) {
  return {
    initialize: vi.fn(),
    parse: vi.fn(async () => {
      if (parses === "throws") throw new Error("cannot parse");
      return parses;
    }),
    render: vi.fn(async (id: string, chart: string) => {
      if (!renders) throw new Error("cannot draw");
      return { svg: `<svg id="${id}"><style>#${id}{}</style><text>${chart}</text></svg>` };
    }),
  };
}

let mermaid: ReturnType<typeof fakeMermaid>;
let imported: Mock<() => void>;

/** Mermaid.tsx loaded afresh, so its cache of loads and drawings starts empty. */
async function load(api: ReturnType<typeof fakeMermaid> | "fails" | "never" = mermaid) {
  vi.resetModules();
  imported = vi.fn();
  vi.doMock("mermaid", () => {
    imported();
    if (api === "fails") throw new Error("offline");
    if (api === "never") return new Promise(() => {});
    return { default: api };
  });
  if (typeof api !== "string") mermaid = api;
  return (await import("./Mermaid")).Mermaid;
}

async function show(...charts: string[]) {
  const Mermaid = await load();
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <>
        {charts.map((chart, i) => (
          <Mermaid key={i} chart={chart} />
        ))}
      </>,
    );
  });
  return result.container;
}

beforeEach(() => {
  mermaid = fakeMermaid();
});

afterEach(() => {
  cleanup();
  vi.doUnmock("mermaid");
  vi.restoreAllMocks();
});

describe("Mermaid", () => {
  it("renders the diagram source on the server, for readers without JavaScript, and never loads Mermaid there", async () => {
    const Mermaid = await load();
    expect(renderToString(<Mermaid chart={CHART} />)).toBe(SOURCE);
    expect(imported).not.toHaveBeenCalled();
    expect(mermaid.initialize).not.toHaveBeenCalled();
  });

  it("shows the source, not marked failed, while Mermaid is still loading", async () => {
    const Mermaid = await load("never");
    let container!: HTMLElement;
    await act(async () => {
      container = render(<Mermaid chart={CHART} />).container;
    });
    expect(imported).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toBe(SOURCE);
  });

  it("draws the chart in the browser with the site's theme", async () => {
    const container = await show(CHART);
    expect(mermaid.initialize).toHaveBeenCalledExactlyOnceWith(MERMAID_CONFIG);
    expect(mermaid.parse).toHaveBeenCalledWith(CHART, { suppressErrors: true });
    const [id, chart] = mermaid.render.mock.calls[0]!;
    expect(id).toMatch(/^mermaid-render-\d+$/);
    expect(chart).toBe(CHART);
    expect(container.children).toHaveLength(1);
    const diagram = container.querySelector(":scope > div.mermaid-diagram")!;
    expect(diagram.querySelector("text")!.textContent).toBe(CHART);
    expect(container.querySelector("pre")).toBeNull();
  });

  it("numbers each drawing it asks Mermaid for, counting up", async () => {
    await show("graph TD; A-->B", "graph TD; C-->D");
    expect(mermaid.render.mock.calls.map(([id]) => id)).toEqual(["mermaid-render-1", "mermaid-render-2"]);
  });

  it("gives each drawing its own ids, so two identical charts never share them", async () => {
    const container = await show(CHART, CHART);
    expect(mermaid.initialize).toHaveBeenCalledTimes(1);
    expect(mermaid.render).toHaveBeenCalledTimes(1);
    const ids = Array.from(container.querySelectorAll("svg"), (svg) => svg.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const svg of container.querySelectorAll("svg")) {
      expect(svg.id).toMatch(/^mermaid-[a-zA-Z0-9]+$/);
      expect(svg.id).not.toMatch(/^mermaid-render-/);
      expect(svg.querySelector("style")!.textContent).toBe(`#${svg.id}{}`);
    }
  });

  it.each([
    ["does not parse, without asking Mermaid to draw it", { parses: false }, 0],
    ["makes Mermaid's parser throw, without asking Mermaid to draw it", { parses: "throws" as const }, 0],
    ["parses but Mermaid fails to draw it", { renders: false }, 1],
  ])("shows the source, marked failed, when the chart %s", async (_name, options, draws) => {
    mermaid = fakeMermaid(options);
    const container = await show(CHART);
    expect(container.innerHTML).toBe(FAILED);
    expect(mermaid.render).toHaveBeenCalledTimes(draws);
  });

  it("shows the source, marked failed, when Mermaid cannot load", async () => {
    const Mermaid = await load("fails");
    let container!: HTMLElement;
    await act(async () => {
      container = render(<Mermaid chart={CHART} />).container;
    });
    expect(container.innerHTML).toBe(FAILED);
  });
});
