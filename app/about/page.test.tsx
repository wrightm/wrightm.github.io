// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import About, { metadata } from "./page";

afterEach(cleanup);

describe("the about page", () => {
  it("has one heading in its main content", () => {
    render(<About />);
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    const heading = screen.getByRole("heading", { level: 1, name: "About" });
    expect(screen.getByRole("main").contains(heading)).toBe(true);
  });

  it("is titled About", () => {
    expect(metadata).toEqual({ title: "About" });
  });
});
