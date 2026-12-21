import { type Page, expect, test } from "@playwright/test";

test("no request leaves the site", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(urls.length).toBeGreaterThan(0);
  const outside = urls.filter((url) => !url.startsWith("data:") && new URL(url).origin !== origin);
  expect(outside).toEqual([]);
});

test("the page title is set in Newsreader", async ({ page }) => {
  await page.goto("/");
  const h1 = page.locator("h1");
  expect(await h1.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^Newsreader/);
  await page.evaluate(() => document.fonts.ready);
  // The title is weight 500, and check() is only true for a face that has loaded, so ask for that one.
  expect(await page.evaluate(() => document.fonts.check("500 52px Newsreader"))).toBe(true);
  const loaded = await page.evaluate(() => Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family));
  expect(loaded).toContain("Newsreader");
});

test.describe("the look", () => {
  test("the page is set in the notebook's type and colours", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const body = await page.locator("body").evaluate((el) => {
      const s = getComputedStyle(el);
      return { background: s.backgroundColor, color: s.color, fontSize: s.fontSize, lineHeight: s.lineHeight };
    });
    expect(body).toEqual({
      background: "rgb(246, 248, 248)",
      color: "rgb(20, 32, 31)",
      fontSize: "17.5px",
      lineHeight: "29.4px",
    });
    const h1 = await page.locator("h1").evaluate((el) => {
      const s = getComputedStyle(el);
      return { fontSize: s.fontSize, fontWeight: s.fontWeight, letterSpacing: s.letterSpacing };
    });
    expect(h1).toEqual({ fontSize: "52px", fontWeight: "500", letterSpacing: "-0.78px" });
    expect((await page.locator("main.wrap").boundingBox())?.width).toBe(720);
  });

  test("the hero has room above and below the title", async ({ page }) => {
    await page.goto("/");
    const hero = await page.locator("main.wrap .hero").evaluate((el) => {
      const s = getComputedStyle(el);
      return { top: s.paddingTop, bottom: s.paddingBottom };
    });
    expect(hero).toEqual({ top: "64px", bottom: "34px" });
  });

  test("the title is 11% of the viewport width, between 36px and 52px, and the page does not scroll sideways", async ({
    page,
  }) => {
    await page.goto("/");
    const measured = await page.locator("h1").evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        size: parseFloat(s.fontSize),
        spacing: parseFloat(s.letterSpacing),
        width: window.innerWidth,
        scroll: document.documentElement.scrollWidth,
      };
    });
    expect(Math.abs(measured.size - Math.min(52, Math.max(36, 0.11 * measured.width)))).toBeLessThan(0.1);
    expect(Math.abs(measured.spacing - measured.size * -0.015)).toBeLessThan(0.01);
    expect(measured.scroll).toBeLessThanOrEqual(measured.width);
  });

  test("on a phone the title is 11% of the viewport width", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "the phone's width is under 473px; the desktop projects are 52px");
    await page.goto("/");
    const { size, width } = await page.locator("h1").evaluate((el) => ({
      size: parseFloat(getComputedStyle(el).fontSize),
      width: window.innerWidth,
    }));
    expect(width).toBeLessThan(473);
    expect(Math.abs(size - 0.11 * width)).toBeLessThan(0.1);
  });

  // The home page has no link in its text yet, so the link colour is read on the not-found page.
  test("a link in the text is the accent colour", async ({ page }) => {
    await page.goto("/no-such-page/");
    const link = page.getByRole("link", { name: "Go to the home page" });
    expect(await link.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(200, 64, 30)");
  });

  test("the header links are on the page and the navigation is labelled", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Site" });
    await expect(nav.getByRole("link")).toHaveText(["Michael Wright", "Guides", "About", "GitHub", "LinkedIn"]);
  });
});

test.describe("the header's links", () => {
  test("name the pages with their trailing slash", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Site" });
    expect(await nav.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")))).toEqual([
      "/",
      "/guides/",
      "/about/",
      "https://github.com/wrightm",
      "https://www.linkedin.com/in/drmwright",
    ]);
  });

  test("move between pages without loading the page again", async ({ page }) => {
    await page.goto("/");
    const guides = page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Guides" });
    // React 19 stores the props of an element it controls under a `__reactProps$...` key on the DOM
    // node once it has hydrated it. A click before that is a plain browser navigation, so wait for it.
    await expect
      .poll(() => guides.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$"))))
      .toBe(true);
    await page.evaluate(() => ((window as unknown as { marker: string }).marker = "same page"));
    await page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Guides" }).click();
    await page.waitForURL("**/guides/");
    await expect(page.locator("h1")).toHaveText("Guides");
    expect(await page.evaluate(() => (window as unknown as { marker?: string }).marker)).toBe("same page");
  });
});

test.describe("the margin note", () => {
  /** Loads the kit page, then reports the left and right edges of the block that holds the text and of the note beside it. */
  async function loadKitEdges(page: Page) {
    await page.goto("/kit/");
    const column = (await page.locator(".with-note").boundingBox())!;
    const note = (await page.locator(".with-note .note").boundingBox())!;
    return {
      column: { left: column.x, right: column.x + column.width },
      note: { left: note.x, right: note.x + note.width },
    };
  }

  const noSidewaysScroll = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  const SKIP_PHONE = "the test sets its own viewport width; the phone is tested at its own width below";

  test("at 1280px sits right of the text column", async ({ page }, info) => {
    test.skip(info.project.name === "phone", SKIP_PHONE);
    await page.setViewportSize({ width: 1280, height: 900 });
    const { column, note } = await loadKitEdges(page);
    expect(note.left).toBeGreaterThan(column.right);
    expect(note.right).toBeLessThanOrEqual(1280);
    expect(await noSidewaysScroll(page)).toBe(true);
  });

  test("at 1100px, the first width it is beside the text, sits right of the column with 16px to spare", async ({
    page,
  }, info) => {
    test.skip(info.project.name === "phone", SKIP_PHONE);
    await page.setViewportSize({ width: 1100, height: 900 });
    const { column, note } = await loadKitEdges(page);
    expect(await page.locator(".note").evaluate((el) => getComputedStyle(el).position)).toBe("absolute");
    expect(note.left).toBeGreaterThan(column.right);
    expect(note.right).toBeLessThanOrEqual(1100 - 16);
    expect(await noSidewaysScroll(page)).toBe(true);
  });

  test("at 1099px sits inside the text column", async ({ page }, info) => {
    test.skip(info.project.name === "phone", SKIP_PHONE);
    await page.setViewportSize({ width: 1099, height: 900 });
    const { column, note } = await loadKitEdges(page);
    expect(await page.locator(".note").evaluate((el) => getComputedStyle(el).position)).toBe("static");
    expect(note.left).toBeGreaterThanOrEqual(column.left);
    expect(note.right).toBeLessThanOrEqual(column.right);
    expect(await noSidewaysScroll(page)).toBe(true);
  });

  test("at 800px sits inside the text column", async ({ page }, info) => {
    test.skip(info.project.name === "phone", SKIP_PHONE);
    await page.setViewportSize({ width: 800, height: 900 });
    const { column, note } = await loadKitEdges(page);
    expect(note.left).toBeGreaterThanOrEqual(column.left);
    expect(note.right).toBeLessThanOrEqual(column.right);
    expect(await noSidewaysScroll(page)).toBe(true);
  });

  test("on a phone sits inside the text column at the device's own width", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "the desktop projects set their own widths in the tests above");
    const { column, note } = await loadKitEdges(page);
    expect(note.left).toBeGreaterThanOrEqual(column.left);
    expect(note.right).toBeLessThanOrEqual(column.right);
  });
});

test.describe("the kit page", () => {
  test("shows each coloured term in its colour on its tint", async ({ page }) => {
    await page.goto("/kit/");
    const colours = await page.locator("span.term").evaluateAll((terms) =>
      terms.map((t) => {
        const s = getComputedStyle(t);
        return [s.color, s.backgroundColor];
      }),
    );
    expect(colours).toEqual([
      ["rgb(177, 69, 27)", "rgb(247, 227, 216)"],
      ["rgb(34, 87, 122)", "rgb(221, 233, 241)"],
      ["rgb(57, 118, 84)", "rgb(224, 239, 230)"],
      ["rgb(109, 76, 143)", "rgb(235, 227, 242)"],
      ["rgb(143, 45, 86)", "rgb(244, 223, 232)"],
      ["rgb(22, 105, 109)", "rgb(217, 238, 238)"],
    ]);
  });

  test("sets the source excerpt on the code background, with 2px corners, a 2px accent rule on the current line and muted numbers", async ({
    page,
  }) => {
    await page.goto("/kit/");
    const part = page.getByRole("region", { name: "Source excerpt" });
    const block = await part.locator("pre.excerpt-code").evaluate((el) => {
      const s = getComputedStyle(el);
      return { background: s.backgroundColor, radius: s.borderTopLeftRadius };
    });
    expect(block).toEqual({ background: "rgb(237, 242, 241)", radius: "2px" });

    const current = await part.locator("[data-current]").evaluate((el) => {
      const s = getComputedStyle(el);
      return { width: s.borderLeftWidth, style: s.borderLeftStyle, colour: s.borderLeftColor };
    });
    expect(current).toEqual({ width: "2px", style: "solid", colour: "rgb(200, 64, 30)" });
    const others = await part.locator("pre.excerpt-code code > span:not([data-current])").evaluateAll((rows) =>
      rows.map((el) => {
        const s = getComputedStyle(el);
        return { width: s.borderLeftWidth, style: s.borderLeftStyle, colour: s.borderLeftColor };
      }),
    );
    expect(others).toHaveLength(6);
    for (const other of others) {
      expect(other).toEqual({ width: "2px", style: "solid", colour: "rgba(0, 0, 0, 0)" });
    }

    const numbers = await part.locator(".excerpt-number").evaluateAll((els) => els.map((el) => getComputedStyle(el).color));
    expect(numbers).toHaveLength(7);
    for (const colour of numbers) expect(colour).toBe("rgb(98, 112, 111)");

    const empty = await part.locator(".excerpt-empty").evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
    expect(empty).toBe("2px");
  });
});
