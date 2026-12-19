// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MarginNote } from "./MarginNote";

afterEach(cleanup);

describe("a margin note", () => {
  it("is an aside with the note class, holding its text", () => {
    render(<MarginNote>Source linked at a pinned release.</MarginNote>);
    const note = screen.getByRole("complementary");
    expect(note.tagName).toBe("ASIDE");
    expect(note.className).toBe("note");
    expect(note.textContent).toBe("Source linked at a pinned release.");
  });
});
