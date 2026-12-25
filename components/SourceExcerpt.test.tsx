// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CONTEXT_LINES, SourceExcerpt } from "./SourceExcerpt";

afterEach(cleanup);

describe("SourceExcerpt", () => {
  it("shows the real line numbers and marks the current line without relying on colour", () => {
    const lines = ["a", 'if (x < y && s == "<b>") {', "c"];
    const { container } = render(<SourceExcerpt excerpt={{ file: "Map.java", line: 41, start: 40, lines }} />);
    expect(container.textContent).toContain("Map.java, line 41");
    const current = container.querySelector("[data-current]")!;
    expect(current.getAttribute("data-current")).toBe("true");
    expect(container.querySelectorAll("[data-current]")).toHaveLength(1);
    expect(current.textContent).toBe(`Current line: 41${lines[1]}`);
    expect(container.querySelector("b")).toBeNull();
    expect(Array.from(container.querySelectorAll("code > span")).map((s) => s.textContent!.match(/\d+/)![0])).toEqual(["40", "41", "42"]);
  });

  it("gives data-current to the current line and to no other line", () => {
    const lines = ["a", "b", "c", "d", "e", "f", "g"];
    const { container } = render(<SourceExcerpt excerpt={{ file: "Map.java", line: 13, start: 10, lines }} />);
    const rows = Array.from(container.querySelectorAll("code > span"));
    expect(rows.map((row) => row.getAttribute("data-current"))).toEqual([null, null, null, "true", null, null, null]);
    expect(rows.map((row) => row.hasAttribute("data-current"))).toEqual([false, false, false, true, false, false, false]);
  });

  it("marks no line when the line it names is outside the lines it was given", () => {
    const { container } = render(<SourceExcerpt excerpt={{ file: "Map.java", line: 99, start: 10, lines: ["a", "b"] }} />);
    expect(container.querySelectorAll("[data-current]")).toHaveLength(0);
    expect(container.textContent).not.toContain("Current line");
  });

  it("styles every line the same except the current one, and sets the line numbers apart", () => {
    const { container } = render(<SourceExcerpt excerpt={{ file: "Map.java", line: 2, start: 1, lines: ["a", "b", "c"] }} />);
    expect(Array.from(container.querySelectorAll("code > span")).map((row) => row.className)).toEqual([
      "excerpt-line",
      "excerpt-line",
      "excerpt-line",
    ]);
    expect(container.querySelector("pre")!.className).toBe("excerpt-code");
    expect(container.querySelector("[data-current] .excerpt-number")!.textContent).toBe("2");
    expect(container.querySelectorAll(".excerpt-number")).toHaveLength(3);
  });

  // A long line scrolls sideways on a phone, and a scrolling region must be reachable from the keyboard.
  it("can be focused from the keyboard so a long line can be scrolled", () => {
    const { container } = render(<SourceExcerpt excerpt={{ file: "M.java", line: 1, start: 1, lines: ["a"] }} />);
    expect(container.querySelector("pre")!.getAttribute("tabindex")).toBe("0");
  });

  it("shows a placeholder when the step names no line", () => {
    const { container } = render(<SourceExcerpt excerpt={null} />);
    expect(container.textContent).toContain("No line of code for this step.");
    expect(container.querySelector("[data-current]")).toBeNull();
    expect(container.querySelector(".excerpt-empty")).not.toBeNull();
  });

  it("shows three lines either side of the current one", () => {
    expect(CONTEXT_LINES).toBe(3);
  });

  // Three lines either side of the current one, so the panel does not jump between steps.
  it("keeps the height of seven lines, with or without a line to show", () => {
    const tall = "calc(10.5em + 1rem)"; // 7 lines of 1.5em, as the browser simplifies it
    const withLine = render(<SourceExcerpt excerpt={{ file: "M.java", line: 1, start: 1, lines: ["a"] }} />);
    expect(withLine.container.querySelector("pre")!.style.minHeight).toBe(tall);
    cleanup();
    const without = render(<SourceExcerpt excerpt={null} />);
    expect((without.container.querySelector(".excerpt-empty") as HTMLElement).style.minHeight).toBe(tall);
  });
});
