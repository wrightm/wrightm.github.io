// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GITHUB, LINKEDIN } from "../lib/site";
import { Header } from "./Header";

// next.config.ts has trailingSlash: true. Next adds the slash to a link's href from that setting at
// build time, through this variable (node_modules/next/dist/client/normalize-trailing-slash.js reads
// process.env.__NEXT_TRAILING_SLASH), so a test outside a build sets it to see what a reader gets.
beforeEach(() => vi.stubEnv("__NEXT_TRAILING_SLASH", "1"));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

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
