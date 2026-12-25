// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Term } from "./Term";

afterEach(cleanup);

describe("a coloured term", () => {
  it("is a span carrying its colour number and its text", () => {
    render(<Term colour={3}>posting list</Term>);
    const term = screen.getByText("posting list");
    expect(term.tagName).toBe("SPAN");
    expect(term.className).toBe("term");
    expect(term.getAttribute("data-colour")).toBe("3");
  });

  it("takes whatever it is given as children", () => {
    render(
      <Term colour={6}>
        <em>segment</em>
      </Term>,
    );
    expect(screen.getByText("segment").closest(".term")?.getAttribute("data-colour")).toBe("6");
  });
});
