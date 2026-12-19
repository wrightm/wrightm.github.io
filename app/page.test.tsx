// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home from "./page";

afterEach(cleanup);

describe("the homepage", () => {
  it("has one heading, Michael's name, in its main content", () => {
    render(<Home />);
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    const heading = screen.getByRole("heading", { level: 1, name: "Michael Wright" });
    expect(screen.getByRole("main").contains(heading)).toBe(true);
  });

  it("sets the heading in the hero block", () => {
    render(<Home />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.parentElement?.className).toBe("hero");
    expect(heading.parentElement?.parentElement).toBe(screen.getByRole("main"));
  });

  it("sits in the text column", () => {
    render(<Home />);
    expect(screen.getByRole("main").className).toBe("wrap");
  });
});
