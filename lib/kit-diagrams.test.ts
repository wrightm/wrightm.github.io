import { describe, expect, it } from "vitest";
import { INVENTED, KIT_DIAGRAMS, readDiagram } from "./kit-diagrams";

// The learning repo's diagram standard (.claude/skills/architecture-diagrams/SKILL.md there), as far
// as a few lines can check it. The rest (one level per diagram, labels that are true) is read by hand.
const LEVELS: Record<string, string> = {
  Context: "flowchart",
  Containers: "flowchart",
  Components: "flowchart",
  Code: "classDiagram",
  Sequence: "sequenceDiagram",
  States: "stateDiagram-v2",
};

const lines = (chart: string) =>
  chart
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** The boxes a reader counts: flowchart boxes and frames, participants, states or classes. */
function boxes(chart: string): number {
  return lines(chart).filter((line) =>
    /^(?:\w+(?:\(\[|\[\(|\{\{|\[)"|subgraph |actor |participant |state "|class \w+)/.test(line),
  ).length;
}

/** Every arrow, message, transition or relation with no label. Arrows from or to [*] need none. */
function unlabelled(chart: string): string[] {
  return lines(chart).filter((line) => {
    if (/^\w+\s*(?:-->|-\.->|==>)/.test(line)) return !/\|[^|]+\|/.test(line);
    if (/^\w+\s*-{1,2}>>/.test(line)) return !/:\s*\S/.test(line);
    if (/^\w+\s*(?:-->|\.\.>)\s*\w+/.test(line)) return !/:\s*\S/.test(line);
    return false;
  });
}

describe("the kit's diagrams", () => {
  it("are one of each type, in the order the standard lists them", () => {
    expect(KIT_DIAGRAMS.map((d) => d.name)).toEqual(["context", "containers", "components", "code", "sequence", "states"]);
  });

  it.each(KIT_DIAGRAMS.map((d) => [d.name]))("%s is titled with its level, drawn with that level's type", (name) => {
    const chart = readDiagram(name);
    const title = /^---\ntitle: "(\w+): ([^"]+)"\n---\n(\S+)/.exec(chart)!;
    expect(title[1]!.toLowerCase()).toBe(name);
    expect(title[3]).toBe(LEVELS[title[1]!]);
  });

  it.each(KIT_DIAGRAMS.map((d) => [d.name]))("%s has at most nine boxes, counting a frame as one", (name) => {
    const count = boxes(readDiagram(name));
    expect(count).toBeGreaterThan(2);
    expect(count).toBeLessThanOrEqual(9);
  });

  it.each(KIT_DIAGRAMS.map((d) => [d.name]))("%s labels every arrow", (name) => {
    expect(unlabelled(readDiagram(name))).toEqual([]);
  });

  it("dashes the external boxes wherever a diagram has one", () => {
    for (const { name } of KIT_DIAGRAMS) {
      const chart = readDiagram(name);
      expect(chart.includes(":::external"), name).toBe(chart.includes("classDef external stroke-dasharray: 5 5"));
    }
  });

  it("finds the checks above fail on a diagram that breaks them", () => {
    expect(unlabelled("flowchart LR\n    a --> b\n    c -->|sends| d")).toEqual(["a --> b"]);
    expect(unlabelled("sequenceDiagram\n    a->>b:\n    a->>b: asks")).toEqual(["a->>b:"]);
    expect(unlabelled("stateDiagram-v2\n    [*] --> a\n    a --> b\n    b --> c: moves")).toEqual(["a --> b"]);
    expect(unlabelled("classDiagram\n    A ..> B\n    A --> C : holds")).toEqual(["A ..> B"]);
    expect(boxes('flowchart LR\n    a["A"]\n    subgraph f["F"]\n    b(["B"])\n    end')).toBe(3);
  });

  it("each has a sentence before it, a key that says it was drawn by hand, and a text version", () => {
    for (const d of KIT_DIAGRAMS) {
      expect(d.before, d.name).toMatch(/^[A-Z].*\.$/);
      expect(d.key, d.name).toMatch(/Drawn by hand from an invented design, not recorded from a running system\.$/);
      expect(d.words, d.name).toMatch(/^[A-Z].*\.$/);
    }
  });

  it("says the operator is invented", () => {
    expect(INVENTED).toBe(
      "The sportsbook in these diagrams is invented: an example operator, not a real company or product.",
    );
  });

  it("reads a diagram from fixtures/diagrams, and fails on a name it does not have", () => {
    expect(readDiagram("states")).toMatch(/^---\ntitle: "States: the life of a bet"\n---\nstateDiagram-v2\n/);
    expect(() => readDiagram("nothing")).toThrow("ENOENT");
  });
});
