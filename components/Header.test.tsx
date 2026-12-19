// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GITHUB, LINKEDIN } from "../lib/site";
import { Header } from "./Header";

afterEach(cleanup);

describe("the header", () => {
  it("holds the name and the four links in one navigation named Site", () => {
    render(<Header />);
    const nav = screen.getByRole("navigation", { name: "Site" });
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    const links = within(nav)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["Michael Wright", "/"],
      ["Guides", "/guides/"],
      ["About", "/about/"],
      ["GitHub", GITHUB],
      ["LinkedIn", LINKEDIN],
    ]);
  });

  it("is the page's banner", () => {
    render(<Header />);
    expect(screen.getByRole("banner")).toBeTruthy();
  });
});
