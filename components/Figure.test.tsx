// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PROBE_KIND } from "../test/figures";
import { tempDir, writeFiles } from "../test/temp";
import { FIXTURE_GUIDES } from "../lib/figures/load";
import type { FigureMeta } from "../lib/figures/registry";
import { Figure } from "./Figure";

// The kit's copy of a recorded trace, under the fixtures: the figure reads no real guide.
const ID = "hash-table/put";
const ALT = "Five keys put into an eight-bucket table, one step at a time";
const putJson = fs.readFileSync(path.join(FIXTURE_GUIDES, "hash-table/animations/put.trace.json"), "utf8");
const CAPTIONS: string[] = JSON.parse(putJson).steps.map((s: { caption: string }) => s.caption);

function parse(markup: string) {
  // A parsed document runs no scripts, so the browser reads the noscript's contents as elements.
  return new DOMParser().parseFromString(`<body>${markup}</body>`, "text/html");
}

const render = (props: Partial<Parameters<typeof Figure>[0]> = {}) =>
  parse(renderToStaticMarkup(<Figure id={ID} alt={ALT} root={FIXTURE_GUIDES} {...props} />));

describe("Figure", () => {
  it("renders the trace's player, then the noscript, and nothing else", () => {
    const body = render().body;
    expect(Array.from(body.children, (el) => el.tagName)).toEqual(["DIV", "NOSCRIPT"]);
    const player = body.querySelector(":scope > div[data-figure-player]")!;
    expect(player.getAttribute("data-figure-player")).toBe("");
    const figure = player.querySelector("figure")!;
    expect(figure.id).toBe("put");
    expect(figure.getAttribute("aria-label")).toBe("Figure: Five puts into an eight-bucket table");
    expect(figure.getAttribute("data-steps")).toBe("13");
    expect(player.querySelector('svg[role="img"]')).not.toBeNull();
    expect(player.querySelector("[aria-live]")!.textContent).toBe(`Step 1 of 13${CAPTIONS[0]}`);
    // put's steps name lines of ChainedHashMap.java, so the frame offers the code.
    expect(player.querySelector("button[aria-pressed]")!.textContent).toBe("Show code");
  });

  it("puts a rule hiding the player, the still with its alt text, and every caption in the noscript", () => {
    const noscript = render().querySelector("body > noscript")!;
    expect(Array.from(noscript.children, (el) => el.tagName)).toEqual(["STYLE", "IMG", "OL"]);
    expect(noscript.querySelector("style")!.textContent).toBe("[data-figure-player]{display:none}");
    const img = noscript.querySelector("img")!;
    expect(img.getAttribute("src")).toBe(`/figures/${ID}.svg`);
    expect(img.getAttribute("alt")).toBe(ALT);
    const items = Array.from(noscript.querySelectorAll("ol > li"));
    expect(items).toHaveLength(13);
    expect(items.map((li) => li.id)).toEqual(CAPTIONS.map((_, i) => `put-${i + 1}`));
    expect(items.map((li) => li.textContent)).toEqual(CAPTIONS);
  });

  it("passes a link to the frame", () => {
    const doc = render({ link: { href: "/guides/hash-map/", text: "Read the part →" } });
    const link = doc.querySelector("figure a.more")!;
    expect(link.getAttribute("href")).toBe("/guides/hash-map/");
    expect(link.textContent).toBe("Read the part →");
  });

  it("puts a prefix before its name when given one, in the figure's id and every caption's address", () => {
    const doc = render({ namePrefix: "part-" });
    expect(doc.querySelector("figure")!.id).toBe("part-put");
    const items = Array.from(doc.querySelectorAll("noscript ol > li"), (li) => li.id);
    expect(items).toEqual(CAPTIONS.map((_, i) => `part-put-${i + 1}`));
    // The still is the figure's own, whatever it is called on the page.
    expect(doc.querySelector("noscript img")!.getAttribute("src")).toBe(`/figures/${ID}.svg`);
  });

  it("reads the trace and its sources from the root it is given", () => {
    const root = tempDir("figure");
    const trace = JSON.parse(putJson);
    trace.title = "From the root given";
    writeFiles(root, {
      "g/animations/t.trace.json": JSON.stringify(trace),
      "g/sources/ChainedHashMap.java": fs.readFileSync(path.join(FIXTURE_GUIDES, "hash-table/sources/ChainedHashMap.java"), "utf8"),
    });
    const doc = render({ id: "g/t", root });
    expect(doc.querySelector("figure")!.id).toBe("t");
    expect(doc.querySelector("figure")!.getAttribute("aria-label")).toBe("Figure: From the root given");
    expect(doc.querySelector("noscript img")!.getAttribute("src")).toBe("/figures/g/t.svg");
    expect(doc.querySelector("noscript li")!.id).toBe("t-1");
  });

  it("ships the browser the slimmed state, with no node values or hashes", () => {
    const root = tempDir("figure-slim");
    const trace = JSON.parse(putJson);
    const node = trace.steps[12].state.buckets[1][0];
    node.value = "VALUE-NOT-SHIPPED";
    node.hash = "0xdeadbeef";
    writeFiles(root, {
      "g/animations/t.trace.json": JSON.stringify(trace),
      "g/sources/ChainedHashMap.java": fs.readFileSync(path.join(FIXTURE_GUIDES, "hash-table/sources/ChainedHashMap.java"), "utf8"),
    });
    const markup = renderToStaticMarkup(<Figure id="g/t" alt="x" root={root} />);
    expect(markup).not.toContain("VALUE-NOT-SHIPPED");
    expect(markup).not.toContain("0xdeadbeef");
  });

  it("fails the build, naming the trace, when the trace is missing", () => {
    expect(() => renderToStaticMarkup(<Figure id="hash-table/nope" alt="x" root={FIXTURE_GUIDES} />)).toThrow(
      "hash-table/nope.trace.json: no trace at hash-table/animations/nope.trace.json",
    );
  });

  // A kind that exists only in this test: the trace is handed in by a stand-in for loadTrace, since
  // validateTrace refuses any kind the site does not have. If the lookup were tied to the hash
  // table again, the hash table player would draw this trace, or nothing would.
  it("plays a trace of another kind with that kind's player, given what that kind's prepare made", async () => {
    const probe = {
      version: 1,
      id: "t/count",
      title: "Counting",
      kind: PROBE_KIND,
      steps: [{ caption: "One.", source: null, state: {} }],
    };
    vi.resetModules();
    vi.doMock("../lib/figures/load", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../lib/figures/load")>()),
      loadTrace: () => probe,
    }));
    try {
      const { FIGURES } = await import("../lib/figures/registry");
      const { Figure: Fresh } = await import("./Figure");
      expect(Object.keys(FIGURES)).not.toContain(PROBE_KIND);
      Object.assign(FIGURES, {
        [PROBE_KIND]: {
          prepare: (trace: typeof probe) => ({ steps: trace.steps.length }),
          Player: ({ meta, data }: { meta: FigureMeta; data: unknown }) => (
            <p data-player="probe">{`${meta.name} ${meta.title} ${JSON.stringify(data)}`}</p>
          ),
          drawing: () => <svg />,
        },
      });
      const doc = parse(renderToStaticMarkup(<Fresh id="t/count" alt="A count" />));
      expect(doc.querySelector("[data-figure-player] > p[data-player='probe']")!.textContent).toBe('count Counting {"steps":1}');
      expect(Array.from(doc.querySelectorAll("noscript li"), (li) => li.textContent)).toEqual(["One."]);
    } finally {
      vi.doUnmock("../lib/figures/load");
      vi.resetModules();
    }
  });
});
