// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import About, { metadata } from "./page";

afterEach(cleanup);

describe("the about page", () => {
  it("has About as its one h1, in its main content, in the text column", async () => {
    render(await About());
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["About"]);
    const main = screen.getByRole("main");
    expect(main.className).toBe("wrap");
    expect(main.contains(screen.getByRole("heading", { level: 1 }))).toBe(true);
  });

  it("shows what content/about.md says, and not the note that marks it as placeholder wording", async () => {
    render(await About());
    const prose = screen.getByRole("main").querySelector(".prose")!;
    expect(Array.from(prose.querySelectorAll("p"), (p) => p.textContent)).toEqual([
      "Physicist turned engineer. I take hard systems apart and show how they work.",
      "Senior Staff Software Engineer in Los Angeles. I used to search for the Higgs boson at CERN. Now I build search, and write guides you can step through.",
    ]);
    expect(prose.textContent).not.toMatch(/placeholder/i);
  });

  it("is titled About and names its own address", () => {
    expect(metadata).toEqual({
      title: "About",
      alternates: {
        canonical: "https://wrightm.github.io/about/",
        types: { "application/atom+xml": "https://wrightm.github.io/feed.xml" },
      },
    });
  });
});
