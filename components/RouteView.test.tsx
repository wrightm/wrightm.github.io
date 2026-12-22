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

  it("is not found for a slug that names nothing", async () => {
    await expect(RouteView({ library, slug: ["nope"], root: FIXTURE_GUIDES })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});
