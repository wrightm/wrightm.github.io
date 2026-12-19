import { expect, test } from "@playwright/test";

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
