// @vitest-environment jsdom
import type { ComponentProps } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GITHUB, LINKEDIN } from "../lib/site";
import { Header } from "./Header";

// Stands in for next/link and shows what the header gives it.
vi.mock("next/link", () => ({
  default: ({ href, className, children }: ComponentProps<"a">) => (
    <a href={href} className={className} data-next-link="">
      {children}
    </a>
  ),
}));

afterEach(cleanup);

describe("the header's links", () => {
  it("use next/link for the pages of the site, with the trailing slash the export has", () => {
    render(<Header />);
    const viaLink = screen
      .getAllByRole("link")
      .filter((a) => a.hasAttribute("data-next-link"))
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(viaLink).toEqual([
      ["Michael Wright", "/"],
      ["Guides", "/guides/"],
      ["About", "/about/"],
    ]);
  });

  it("give the name, and only the name, the name class", () => {
    render(<Header />);
    const classes = screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("class")]);
    expect(classes).toEqual([
      ["Michael Wright", "name"],
      ["Guides", null],
      ["About", null],
      ["GitHub", null],
      ["LinkedIn", null],
    ]);
  });

  it("leave GitHub and LinkedIn as plain anchors", () => {
    render(<Header />);
    const plain = screen
      .getAllByRole("link")
      .filter((a) => !a.hasAttribute("data-next-link"))
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(plain).toEqual([
      ["GitHub", GITHUB],
      ["LinkedIn", LINKEDIN],
    ]);
  });
});
