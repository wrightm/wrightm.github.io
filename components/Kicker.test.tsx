// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Kicker } from "./Kicker";

afterEach(cleanup);

describe("the kicker", () => {
  it("renders its text in a paragraph", () => {
    render(<Kicker>Latest · Part 3</Kicker>);
    const kicker = screen.getByText("Latest · Part 3");
    expect(kicker.tagName).toBe("P");
    expect(kicker.className).toBe("kicker");
  });
});
