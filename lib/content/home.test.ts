// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { tempDir, writeFiles } from "../../test/temp";
import { loadAbout, loadHome, renderAbout } from "./home";

const HEADLINE = "Physicist turned engineer. I take hard systems apart and show how they work.";
const LEAD =
  "Senior Staff Software Engineer @ FanDuel. I used to search for the Higgs boson at CERN. Now I contribute to open source, build distributed systems and write guides you can step through.";

const root = (files: Record<string, string>) => {
  const dir = tempDir("home");
  writeFiles(dir, files);
  return dir;
};
const failure = (yaml: string) => {
  try {
    loadHome(root({ "home.yaml": yaml }));
  } catch (error) {
    return (error as Error).message;
  }
  return "did not throw";
};

describe("loadHome", () => {
  it("reads the headline and the lead from home.yaml", () => {
    expect(loadHome(root({ "home.yaml": "headline: One.\nlead: Two.\n" }))).toEqual({ headline: "One.", lead: "Two." });
  });

  it("names home.yaml when it is not there", () => {
    expect(() => loadHome(tempDir("home-none"))).toThrow(/^home\.yaml: cannot be read \(.+\)$/);
  });

  it("fails, naming home.yaml, when it is not YAML", () => {
    expect(failure("headline: [unclosed")).toMatch(/^home\.yaml: not valid YAML \(.+\)$/);
  });

  it.each([
    ["a list", "- headline\n- lead\n"],
    ["a single word", "headline\n"],
    ["nothing", "null\n"],
  ])("fails when it is %s rather than a headline and a lead", (_, yaml) => {
    expect(failure(yaml)).toBe("home.yaml: must have a headline and a lead, written as text");
  });

  it.each(["headline", "lead"])("fails when the %s is missing, empty or not text", (key) => {
    const other = key === "headline" ? "lead" : "headline";
    for (const value of ["\"\"", "", "42", "[a]"]) {
      expect(failure(`${other}: Fine.\n${key}: ${value}\n`)).toBe(`home.yaml: needs a ${key}, written as text`);
    }
    expect(failure(`${other}: Fine.\n`)).toBe(`home.yaml: needs a ${key}, written as text`);
  });

  it("fails on a key it does not know, naming it", () => {
    expect(failure("headline: A.\nlead: B.\nsubtitle: C.\n")).toBe(
      'home.yaml: has the unknown key "subtitle"; the keys are headline and lead',
    );
  });
});

describe("the committed home.yaml", () => {
  it("is Michael's wording: the headline and the lead, and nothing else", () => {
    expect(loadHome()).toEqual({ headline: HEADLINE, lead: LEAD });
    const file = fs.readFileSync(path.join(process.cwd(), "content", "home.yaml"), "utf8");
    expect(file).toBe(`headline: ${HEADLINE}\nlead: ${LEAD}\n`);
  });
});

describe("loadAbout", () => {
  it("reads about.md as it is written", () => {
    expect(loadAbout(root({ "about.md": "A line.\n" }))).toBe("A line.\n");
  });

  it("names about.md when it is not there", () => {
    expect(() => loadAbout(tempDir("about-none"))).toThrow(/^about\.md: cannot be read \(.+\)$/);
  });

  it("is Michael's wording: the headline and the lead as two paragraphs, and nothing else", () => {
    expect(loadAbout()).toBe(`${HEADLINE}\n\n${LEAD}\n`);
  });
});

describe("renderAbout", () => {
  const FIGURE = "![A figure](animations/put.svg)\n";

  it("names about in the error for a figure that has no trace", async () => {
    await expect(renderAbout(FIGURE, tempDir("about-none"))).rejects.toThrow(
      /^about: animations\/put\.svg has no committed trace \(about\/animations\/put\.trace\.json\)$/,
    );
  });

  it("reads a figure's trace from the root it is given, under about/", async () => {
    const dir = tempDir("about-figure");
    const from = path.join(process.cwd(), "fixtures", "content", "guides", "example", "first-part");
    fs.mkdirSync(path.join(dir, "about", "animations"), { recursive: true });
    fs.copyFileSync(path.join(from, "animations", "put.trace.json"), path.join(dir, "about", "animations", "put.trace.json"));
    fs.cpSync(path.join(from, "sources"), path.join(dir, "about", "sources"), { recursive: true });
    const { container } = render(await renderAbout(FIGURE, dir));
    expect(container.querySelector("figure[data-figure]")!.id).toBe("put");
  });
});
