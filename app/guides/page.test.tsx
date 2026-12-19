// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Guides, { metadata } from "./page";

afterEach(cleanup);

describe("the guides page", () => {
  it("has one heading in its main content", () => {
    render(<Guides />);
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    const heading = screen.getByRole("heading", { level: 1, name: "Guides" });
    expect(screen.getByRole("main").contains(heading)).toBe(true);
  });

  it("is titled Guides", () => {
    expect(metadata).toEqual({ title: "Guides" });
  });
});
