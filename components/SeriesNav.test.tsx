// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FIXTURES, loadLibrary } from "../lib/content/guides";
import { SeriesNav } from "./SeriesNav";

afterEach(cleanup);

const { parts } = loadLibrary(FIXTURES).series[0]!;
const first = parts[0]!;
const second = parts[1]!;

describe("SeriesNav", () => {
  it("draws nothing for a guide with no neighbours, such as one in no series", () => {
    const { container } = render(<SeriesNav previous={null} next={null} />);
    expect(container.innerHTML).toBe("");
  });

  it("on part 1 shows only Next, with the next part's title, linking to it", () => {
    render(<SeriesNav previous={null} next={second} />);
    const nav = screen.getByRole("navigation", { name: "Parts of this series" });
    expect(nav.className).toBe("series-nav");
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    const next = links[0]!;
    expect(next.textContent).toBe("Next The second part of the example series");
    expect(next.getAttribute("href")).toBe("/guides/example/second-part/");
    expect(next.getAttribute("rel")).toBe("next");
    expect(next.className).toBe("next");
    expect(next.querySelector(".label")!.textContent).toBe("Next");
  });

  it("on the last part shows only Previous, with the previous part's title, linking to it", () => {
    render(<SeriesNav previous={first} next={null} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    const previous = links[0]!;
    expect(previous.textContent).toBe("Previous The first part of the example series");
    expect(previous.getAttribute("href")).toBe("/guides/example/first-part/");
    expect(previous.getAttribute("rel")).toBe("prev");
    expect(previous.className).toBe("previous");
    expect(previous.querySelector(".label")!.textContent).toBe("Previous");
  });

  it("shows Previous then Next when the part has both", () => {
    render(<SeriesNav previous={first} next={second} />);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("rel"))).toEqual(["prev", "next"]);
  });

  it("links where the caller says, for a page that cannot link to the parts' own pages", () => {
    render(<SeriesNav previous={first} next={second} hrefOf={(g) => `#to-${g.part}`} />);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["#to-1", "#to-2"]);
  });
});
