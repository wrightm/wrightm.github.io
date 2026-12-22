// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FIXTURES, loadLibrary } from "../lib/content/guides";
import { FIXTURE_GUIDES } from "../lib/figures/load";
import { RouteView } from "./RouteView";

afterEach(cleanup);

const library = loadLibrary(FIXTURES);
const view = async (slug: string[]) => render(await RouteView({ library, slug, root: FIXTURE_GUIDES }));

describe("RouteView", () => {
  it("shows a series' page in the text column", async () => {
    const { container } = await view(["example"]);
    const main = container.firstElementChild!;
    expect(main.tagName).toBe("MAIN");
    expect(main.className).toBe("wrap");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("An example series");
    expect(screen.getByRole("list").className).toBe("parts");
  });

  it("shows a guide's article in the text column, its figures read from the root it is given", async () => {
    const { container } = await view(["example", "first-part"]);
    const main = container.firstElementChild!;
    expect(main.tagName).toBe("MAIN");
    expect(main.className).toBe("wrap");
    expect(main.firstElementChild!.tagName).toBe("ARTICLE");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("The first part of the example series");
    expect(screen.getByRole("figure").id).toBe("put");
  });

  it("carries one JSON-LD script on a guide's page, describing that guide, and none on a series' page", async () => {
    const { container } = await view(["example", "first-part"]);
    const scripts = container.querySelectorAll('script[type="application/ld+json"]');
    expect(scripts).toHaveLength(1);
    expect(JSON.parse(scripts[0]!.textContent!)).toMatchObject({
      "@type": "Article",
      headline: "The first part of the example series",
      mainEntityOfPage: "https://wrightm.github.io/guides/example/first-part/",
    });
    expect(container.querySelector("main")!.contains(scripts[0]!)).toBe(true);
    cleanup();
    const series = await view(["example"]);
    expect(series.container.querySelectorAll("script")).toHaveLength(0);
  });

  it("is not found for a slug that names nothing", async () => {
    await expect(RouteView({ library, slug: ["nope"], root: FIXTURE_GUIDES })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});
