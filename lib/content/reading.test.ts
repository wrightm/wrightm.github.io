import { describe, expect, it } from "vitest";
import { FIXTURES, loadLibrary } from "./guides";
import { figureCount, firstFigure, readingMinutes } from "./reading";

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

describe("readingMinutes", () => {
  it.each([
    [0, 1],
    [1, 1],
    [199, 1],
    [200, 1],
    [201, 2],
    [400, 2],
    [401, 3],
    [1000, 5],
  ])("counts %i words as %i minutes", (count, minutes) => {
    expect(readingMinutes(words(count))).toBe(minutes);
  });

  it("splits words on any run of white space, lines included", () => {
    expect(readingMinutes(Array.from({ length: 201 }, () => "w").join("\n\n  \t"))).toBe(2);
  });

  it("does not count a fenced code block, whichever fence is used", () => {
    expect(readingMinutes(`${words(150)}\n\n\`\`\`java\n${words(500)}\n\`\`\`\n\n${words(50)}`)).toBe(1);
    expect(readingMinutes(`${words(150)}\n\n~~~\n${words(500)}\n~~~\n\n${words(51)}`)).toBe(2);
  });

  it("does not let another kind of fence, a shorter one or one with text after it close a block", () => {
    expect(readingMinutes(`\`\`\`\n${words(300)}\n~~~\n${words(300)}\n\`\`\`\n${words(10)}`)).toBe(1);
    expect(readingMinutes(`\`\`\`\`\n${words(300)}\n\`\`\`\n${words(300)}\n\`\`\`\`\n${words(10)}`)).toBe(1);
    expect(readingMinutes(`\`\`\`\n${words(300)}\n\`\`\`js\n${words(300)}\n\`\`\`\n${words(10)}`)).toBe(1);
  });

  it("closes a block with a longer fence, an indented one or one with spaces after it", () => {
    expect(readingMinutes(`\`\`\`\ncode\n\`\`\`\`\n${words(201)}`)).toBe(2);
    expect(readingMinutes(`\`\`\`\ncode\n   \`\`\`\n${words(201)}`)).toBe(2);
    expect(readingMinutes(`\`\`\`\ncode\n\`\`\`  \n${words(201)}`)).toBe(2);
  });

  it("does not take three backticks in the middle of a line for a fence", () => {
    expect(readingMinutes(`Write \`\`\` to start a block, then ${words(205)}`)).toBe(2);
  });

  it("counts the prose after a code block", () => {
    expect(readingMinutes(`\`\`\`\ncode\n\`\`\`\n${words(201)}`)).toBe(2);
  });

  it("counts inline code, which is part of a sentence", () => {
    expect(readingMinutes(`${words(199)} \`a b c\``)).toBe(2);
  });

  it("does not count text from an unclosed fence to the end", () => {
    expect(readingMinutes(`${words(10)}\n\`\`\`\n${words(900)}`)).toBe(1);
  });
});

describe("figureCount", () => {
  it("counts the images that are a figure's still", () => {
    const body = "![Put](animations/put.svg)\n\ntext ![Resize](animations/resize.svg#step=3) more\n";
    expect(figureCount(body)).toBe(2);
  });

  it("counts a still with a title, and one in a folder", () => {
    expect(figureCount('![x](animations/put.svg "A title")')).toBe(1);
    expect(figureCount("![x](../hash-map/animations/put.svg)")).toBe(1);
  });

  it("counts a still whose title is set off by more than one space", () => {
    expect(figureCount('![x](animations/put.svg   "A title")')).toBe(1);
  });

  it("does not count other images, links to a still, or nothing", () => {
    expect(figureCount("![x](photo.png)")).toBe(0);
    expect(figureCount("[put](animations/put.svg)")).toBe(0);
    expect(figureCount("![x](animations/put.png)")).toBe(0);
    expect(figureCount("![x](diagram.svg)")).toBe(0);
    expect(figureCount("")).toBe(0);
  });

  it("does not count an image written inside a code block", () => {
    expect(figureCount("```md\n![x](animations/put.svg)\n```\n![y](animations/put.svg)")).toBe(1);
  });

  it("counts an image with no alt text", () => {
    expect(figureCount("![](animations/put.svg)")).toBe(1);
  });
});

describe("firstFigure", () => {
  const guide = (body: string) => ({ path: "hash-map", body });

  it("names the first figure's id, from the guide's path and the still's name, with its alt text", () => {
    const body = "Text.\n\n![Putting keys](animations/put.svg)\n\n![Growing](animations/resize.svg)\n";
    expect(firstFigure(guide(body))).toEqual({ id: "hash-map/put", alt: "Putting keys" });
  });

  it("reads a still with a title or a fragment, and one in a folder", () => {
    expect(firstFigure(guide('![A](animations/put.svg "T")'))).toEqual({ id: "hash-map/put", alt: "A" });
    expect(firstFigure(guide("![B](animations/put.svg#step=2)"))).toEqual({ id: "hash-map/put", alt: "B" });
    expect(firstFigure(guide("![C](../x/animations/resize.svg)"))).toEqual({ id: "hash-map/resize", alt: "C" });
  });

  it("skips an image that is not a figure's still, and one inside a code block", () => {
    const body = "![Photo](photo.png)\n\n```md\n![Code](animations/code.svg)\n```\n\n![Real](animations/real.svg)\n";
    expect(firstFigure(guide(body))).toEqual({ id: "hash-map/real", alt: "Real" });
  });

  it("is null when there is no figure", () => {
    expect(firstFigure(guide("Just words.\n\n![Photo](photo.png)\n"))).toBeNull();
    expect(firstFigure(guide(""))).toBeNull();
  });

  it("finds the fixture's one figure, and none in the guides without one", () => {
    const library = loadLibrary(FIXTURES);
    const [first, second] = library.series[0]!.parts;
    expect(firstFigure(first!)).toEqual({
      id: "example/first-part/put",
      alt: "Putting three keys into a hash table",
    });
    expect(firstFigure(second!)).toBeNull();
    expect(firstFigure(library.standalone[0]!)).toBeNull();
  });
});
