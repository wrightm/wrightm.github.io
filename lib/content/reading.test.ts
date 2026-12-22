import { describe, expect, it } from "vitest";
import { figureCount, readingMinutes } from "./reading";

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
