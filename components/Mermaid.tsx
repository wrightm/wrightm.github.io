"use client";

import { Suspense, use, useEffect, useId, useState } from "react";
import { MERMAID_CONFIG } from "../lib/mermaid-theme";

/**
 * A Mermaid diagram, drawn in the browser. On the server, without JavaScript, while Mermaid loads
 * and when it cannot draw the chart, the chart's source shows instead, as readable text; a chart
 * that fails never breaks the rest of the page. Mermaid is imported only when a diagram is drawn,
 * so a page with none never loads it.
 */
export function Mermaid({ chart }: { chart: string }) {
  // False on the server and while hydrating, so both render the source; true once in the browser.
  const [isClient, setClient] = useState(false);
  // No dependency list on purpose: after the first run, setting true again changes nothing, so
  // React skips the render. An empty list would do the same and only add a mutant no test can tell
  // from this.
  useEffect(() => setClient(true));
  if (!isClient) return <Source chart={chart} />;
  return (
    <Suspense fallback={<Source chart={chart} />}>
      <MermaidDiagram chart={chart} />
    </Suspense>
  );
}

/**
 * The chart's source. It can be wider than a phone, so it scrolls, and is a named region that takes
 * focus to be scrolled by keys, as renderMarkdown makes every code block.
 */
function Source({ chart, failed = false }: { chart: string; failed?: boolean }) {
  return (
    <pre className="mermaid-source" role="region" aria-label="Diagram source" tabIndex={0} data-mermaid={failed ? "failed" : undefined}>
      {chart}
    </pre>
  );
}

type MermaidApi = (typeof import("mermaid"))["default"];

let loading: Promise<MermaidApi> | undefined;

/** Mermaid, loaded and set up once for the page. It rejects when Mermaid cannot load. */
function loadMermaid(): Promise<MermaidApi> {
  loading ??= import("mermaid").then((m) => {
    m.default.initialize(MERMAID_CONFIG);
    return m.default;
  });
  return loading;
}

let renders = 0;

/** The SVG for a chart and the id Mermaid gave it, or null when Mermaid cannot load or the chart does not parse or draw. */
async function draw(chart: string): Promise<{ svg: string; id: string } | null> {
  try {
    const mermaid = await loadMermaid();
    // Parse first: a failed render leaves Mermaid's error graphic in the document.
    if (!(await mermaid.parse(chart, { suppressErrors: true }))) return null;
    const id = `mermaid-render-${++renders}`;
    return { svg: (await mermaid.render(id, chart)).svg, id };
  } catch {
    return null;
  }
}

/** Cached by chart, not by instance: React may retry a suspended first render with a new id. */
const drawings = new Map<string, ReturnType<typeof draw>>();

function MermaidDiagram({ chart }: { chart: string }) {
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  if (!drawings.has(chart)) drawings.set(chart, draw(chart));
  const drawn = use(drawings.get(chart)!);
  if (drawn === null) return <Source chart={chart} failed />;
  // Swap in this instance's id, so two identical charts on a page never share SVG ids.
  return <div className="mermaid-diagram" dangerouslySetInnerHTML={{ __html: drawn.svg.replaceAll(drawn.id, id) }} />;
}
