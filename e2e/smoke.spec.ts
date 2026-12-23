import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { type Locator, type Page, expect, test } from "@playwright/test";

/**
 * Waits until React has hydrated a figure, so a press reaches its handlers, and until every diagram
 * on its page is drawn or has failed. A drawn diagram is not the height of its source, so one that
 * lands between Playwright aiming a click and making it moves the button away from the click (on
 * the kit, by a thousand pixels on a phone) and the press is lost.
 */
async function hydratedFigure(figure: Locator) {
  const next = figure.getByRole("button", { name: "Next" });
  await expect
    .poll(() => next.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$"))))
    .toBe(true);
  await expect(figure.page().locator('pre.mermaid-source:not([data-mermaid="failed"])')).toHaveCount(0);
}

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
  // The title is weight 500 and Newsreader has a face of that weight (latin-500.css), so check() is
  // true only once that face has loaded. Without such a face it would pass on the nearest weight.
  expect(await page.evaluate(() => document.fonts.check("500 52px Newsreader"))).toBe(true);
  const loaded = await page.evaluate(() => Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family));
  expect(loaded).toContain("Newsreader");
});

// A weight with no face of its own is drawn from the nearest one the browser has, so check() and
// the computed weight both pass without it. Ask for the face itself: declared, and loaded for use.
test("a figure's buttons are set in IBM Plex Sans 500, from a face of that weight", async ({ page }) => {
  await page.goto("/kit/");
  const next = page.locator("figure[data-figure]").first().getByRole("button", { name: "Next" });
  expect(await next.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("500");
  await page.evaluate(() => document.fonts.ready);
  const faces = await page.evaluate(() =>
    Array.from(document.fonts)
      .filter((f) => f.family.replace(/"/g, "") === "IBM Plex Sans" && f.status === "loaded")
      .map((f) => f.weight),
  );
  expect(faces).toContain("500");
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
    expect((await page.locator("main.wide").boundingBox())?.width).toBe(900);
  });

  test("the guides page is in the 720px text column", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/guides/");
    expect((await page.locator("main.wrap").boundingBox())?.width).toBe(720);
  });

  test("the hero has room above and below the title", async ({ page }) => {
    await page.goto("/");
    const hero = await page.locator("main.wide .hero").evaluate((el) => {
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

  test("shows its code block and table as a guide renders them: the table still a table, in a region that scrolls", async ({ page }) => {
    await page.goto("/kit/");
    const part = page.getByRole("region", { name: "Code block", exact: true });
    await expect(part.getByRole("region", { name: "Code block: java" })).toHaveAttribute("tabindex", "0");
    const region = part.getByRole("region", { name: "Table: Operation, Cost" });
    await expect(region).toHaveAttribute("tabindex", "0");
    expect(await region.evaluate((el) => getComputedStyle(el).overflowX)).toBe("auto");
    expect(await region.getByRole("table").evaluate((el) => getComputedStyle(el).display)).toBe("table");
  });

  test("keeps the code in its table on one line", async ({ page }) => {
    await page.goto("/kit/");
    const code = await page
      .getByRole("region", { name: "Code block", exact: true })
      .locator(".prose :is(td, th) code")
      .evaluateAll((els) => els.map((el) => ({ text: el.textContent, lines: el.getClientRects().length })));
    expect(code).toEqual([{ text: "hash & (table.length - 1)", lines: 1 }]);
  });

  test("does not scroll sideways at 360 wide, with the code in its table kept whole", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/kit/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    const code = await page
      .getByRole("region", { name: "Code block", exact: true })
      .locator(".prose :is(td, th) code")
      .evaluateAll((els) => els.map((el) => ({ text: el.textContent, lines: el.getClientRects().length })));
    expect(code).toEqual([{ text: "hash & (table.length - 1)", lines: 1 }]);
  });

  test("marks its bulleted lists with discs and its numbered lists with numbers, indented, in the body's type", async ({ page }) => {
    await page.goto("/kit/");
    const prose = page.getByRole("region", { name: "List" }).locator(".prose");
    const look = (selector: string) =>
      prose.locator(selector).first().evaluate((list) => {
        const s = getComputedStyle(list);
        const p = getComputedStyle(list.parentElement!.querySelector(":scope > p")!);
        const item = list.querySelector("li")!;
        return {
          marker: s.listStyleType,
          position: s.listStylePosition,
          indented: item.getBoundingClientRect().left - list.parentElement!.getBoundingClientRect().left > 0,
          sameType: [s.fontSize, s.lineHeight].join() === [p.fontSize, p.lineHeight].join(),
          spacing: [s.marginTop, s.marginBottom].join() === [p.marginTop, p.marginBottom].join(),
        };
      });
    const expected = { position: "outside", indented: true, sameType: true, spacing: true };
    expect(await look(":scope > ul")).toEqual({ marker: "disc", ...expected });
    expect(await look(":scope > ol")).toEqual({ marker: "decimal", ...expected });
  });

  test("indents a list inside a list further than its parent, and numbers it", async ({ page }) => {
    await page.goto("/kit/");
    const part = page.getByRole("region", { name: "List" });
    const [outer, inner] = await Promise.all(
      [".prose > ul > li", ".prose li > ol > li"].map((selector) =>
        part.locator(selector).first().evaluate((li) => ({ left: li.getBoundingClientRect().left, marker: getComputedStyle(li.parentElement!).listStyleType })),
      ),
    );
    expect([outer!.marker, inner!.marker]).toEqual(["disc", "decimal"]);
    expect(inner!.left).toBeGreaterThan(outer!.left);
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

  test("Tab reaches each figure's controls in order, each with a visible focus outline, and nothing in its dots", async ({
    page,
    browserName,
  }) => {
    // Safari's Tab reaches only text fields unless the reader turns on "Press Tab to highlight each
    // item"; Option-Tab reaches every control, so that is the key a Safari reader uses.
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await page.goto("/kit/");
    for (const figure of await page.locator("figure[data-figure]").all()) await hydratedFigure(figure);
    await expect(page.locator(".dots :is(a, button, input, select, textarea, [tabindex], [contenteditable])")).toHaveCount(0);

    // Walk the whole page with Tab, from the top, until focus comes back round to where it has been.
    const reached: { figure: string; name: string; inDots: boolean; outline: string; ringInFrame: boolean }[] = [];
    for (let presses = 0; presses < 300; presses++) {
      await page.keyboard.press(tab);
      const here = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body || el.hasAttribute("data-walked")) return null;
        el.setAttribute("data-walked", "");
        const s = getComputedStyle(el);
        const figure = el.closest("figure[data-figure]");
        // The frame hides whatever overflows it, so a control's ring is seen only if all of it,
        // grown from the control's box by the outline's width and offset, lies inside the frame.
        // The figure's own ring is drawn outside the frame and is not clipped by it.
        let ringInFrame = true;
        if (figure && figure !== el) {
          const grow = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
          const ring = el.getBoundingClientRect();
          const frame = figure.getBoundingClientRect();
          ringInFrame =
            ring.left - grow >= frame.left &&
            ring.top - grow >= frame.top &&
            ring.right + grow <= frame.right &&
            ring.bottom + grow <= frame.bottom;
        }
        return {
          figure: figure?.id ?? "",
          name: el.tagName === "FIGURE" ? "figure" : el.textContent!.replace(/[◀▶]/g, "").trim(),
          inDots: el.closest(".dots") !== null,
          outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`,
          ringInFrame,
        };
      });
      if (here === null) break;
      reached.push(here);
    }

    expect(reached.filter((r) => r.inDots)).toEqual([]);
    const inFigures = reached.filter((r) => r.figure !== "");
    expect(inFigures.map((r) => `${r.figure}: ${r.name}`)).toEqual(
      [
        ["frame", ["Back", "Next"]],
        ["put", ["Back", "Next", "Show code"]],
        ["high-bits", ["Back", "Next", "Show code"]],
        ["part-put", ["Back", "Next", "Show code"]],
        ["home-put", ["Back", "Next", "Show code", "Read the part →"]],
      ].flatMap(([figure, controls]) => ["figure", ...(controls as string[])].map((name) => `${figure}: ${name}`)),
    );
    for (const r of inFigures) expect(r.outline, `${r.figure}: ${r.name}`).toBe("solid 2px rgb(200, 64, 30)");
    expect(inFigures.filter((r) => !r.ringInFrame).map((r) => `${r.figure}: ${r.name}`)).toEqual([]);
  });
});

test.describe("the figure frame", () => {
  // The kit's three-step frame. Its stage shows the step's caption as text.
  const NAME = "frame";
  const figureOn = (page: Page) => page.locator(`figure#${NAME}[data-figure]`);
  const stepLabel = (page: Page) => figureOn(page).locator("[aria-live] b");

  /** Collects console errors and page errors from the moment it is called. */
  function errorsOn(page: Page): string[] {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`console: ${message.text()}`);
    });
    page.on("pageerror", (error) => errors.push(`page error: ${error.message}`));
    return errors;
  }

  /** Waits until React has hydrated the figure, so a press reaches its handlers. */
  async function hydrated(page: Page) {
    await hydratedFigure(figureOn(page));
  }

  test("Next changes the caption, and the address follows without adding to history", async ({ page }) => {
    await page.goto("/kit/");
    await hydrated(page);
    const caption = figureOn(page).locator("[aria-live]");
    await expect(caption).toHaveText(/^Step 1 of 3The stage holds the drawing/);
    const length = await page.evaluate(() => history.length);
    await figureOn(page).getByRole("button", { name: "Next" }).click();
    await expect(caption).toHaveText(/^Step 2 of 3Next and Back move one step/);
    expect(new URL(page.url()).hash).toBe(`#${NAME}-2`);
    expect(await page.evaluate(() => history.length)).toBe(length);
  });

  test("the arrow keys step the figure while it has focus", async ({ page }) => {
    await page.goto("/kit/");
    await hydrated(page);
    await figureOn(page).focus();
    await page.keyboard.press("ArrowRight");
    await expect(stepLabel(page)).toHaveText("Step 2 of 3");
    await page.keyboard.press("ArrowLeft");
    await expect(stepLabel(page)).toHaveText("Step 1 of 3");
  });

  test("an address opens the figure at the step it names", async ({ page }) => {
    const errors = errorsOn(page);
    await page.goto(`/kit/#${NAME}-2`);
    await expect(stepLabel(page)).toHaveText("Step 2 of 3");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("an address brings the figure into view, its top at the top of the window", async ({ page }) => {
    // The frame starts inside the first screen on /kit/, so the test asks for more than "visible":
    // the page must have scrolled until the figure's top is at the top of the window.
    await page.goto("/kit/");
    await hydrated(page);
    const before = await figureOn(page).evaluate((el) => ({
      top: el.getBoundingClientRect().top,
      room: document.documentElement.scrollHeight - window.innerHeight,
    }));
    expect(before.top).toBeGreaterThan(100);
    expect(before.room).toBeGreaterThan(before.top);

    await page.goto(`/kit/#${NAME}-2`);
    await expect(stepLabel(page)).toHaveText("Step 2 of 3");
    await expect(figureOn(page)).toBeInViewport();
    // Math.abs, because a top a hair above the window rounds to -0, which toBe(0) refuses.
    await expect
      .poll(() => figureOn(page).evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top))))
      .toBe(0);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  });

  test("a wrong address leaves the page at the top", async ({ page }) => {
    await page.goto(`/kit/#${NAME}-99`);
    await hydrated(page);
    await page.waitForLoadState("networkidle");
    await expect(stepLabel(page)).toHaveText("Step 1 of 3");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  for (const wrong of [`${NAME}-99`, `${NAME}-0`, `${NAME}-x`, "other-2"]) {
    test(`a wrong address, #${wrong}, opens the figure at step 1 with no error`, async ({ page }) => {
      const errors = errorsOn(page);
      await page.goto(`/kit/#${wrong}`);
      await hydrated(page);
      await expect(stepLabel(page)).toHaveText("Step 1 of 3");
      await page.waitForLoadState("networkidle");
      expect(errors).toEqual([]);
    });
  }

  test("its buttons are reached by Tab and show a visible focus outline", async ({ page, browserName }) => {
    // Safari's Tab reaches only text fields unless the reader turns on "Press Tab to highlight each
    // item"; Option-Tab reaches every control, so that is the key a Safari reader uses.
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await page.goto("/kit/");
    await hydrated(page);
    await figureOn(page).focus();
    for (const name of ["Back", "Next"]) {
      await page.keyboard.press(tab);
      const button = figureOn(page).getByRole("button", { name });
      await expect(button).toBeFocused();
      const outline = await button.evaluate((el) => {
        const s = getComputedStyle(el);
        return { style: s.outlineStyle, width: s.outlineWidth, colour: s.outlineColor };
      });
      expect(outline).toEqual({ style: "solid", width: "2px", colour: "rgb(200, 64, 30)" });
    }
  });

  // An end button keeps focus, so its ring must be drawn at full strength: nothing between the
  // button and the figure may be faded, or the ring fades with it.
  for (const [at, name, presses] of [
    ["step 1", "Back", 1],
    ["the last step", "Next", 2],
  ] as const) {
    test(`at ${at} the aria-disabled ${name} button, focused, draws its ring at full strength`, async ({
      page,
      browserName,
    }) => {
      const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
      await page.goto(at === "step 1" ? "/kit/" : `/kit/#${NAME}-3`);
      await hydrated(page);
      await expect(stepLabel(page)).toHaveText(at === "step 1" ? "Step 1 of 3" : "Step 3 of 3");
      await figureOn(page).focus();
      for (let i = 0; i < presses; i++) await page.keyboard.press(tab);
      const button = figureOn(page).getByRole("button", { name });
      await expect(button).toBeFocused();
      await expect(button).toHaveAttribute("aria-disabled", "true");
      const ring = await button.evaluate((el) => {
        const opacities: string[] = [];
        for (let node: Element | null = el; node && node.tagName !== "BODY"; node = node.parentElement) {
          opacities.push(getComputedStyle(node).opacity);
          if (node.tagName === "FIGURE") break;
        }
        const s = getComputedStyle(el);
        return { opacities, style: s.outlineStyle, width: s.outlineWidth, colour: s.outlineColor };
      });
      expect(ring).toEqual({
        opacities: ["1", "1", "1"],
        style: "solid",
        width: "2px",
        colour: "rgb(200, 64, 30)",
      });
    });
  }

  test("is drawn in the notebook's frame: a hard border and shadow, 2px corners, a grid stage", async ({ page }) => {
    await page.goto("/kit/");
    const figure = await figureOn(page).evaluate((el) => {
      const s = getComputedStyle(el);
      const rule = Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .find((r): r is CSSStyleRule => r instanceof CSSStyleRule && r.selectorText === ".figure")!;
      const sides = ["Top", "Right", "Bottom", "Left"] as const;
      return {
        declared: rule.style.getPropertyValue("border"),
        widths: sides.map((side) => s.getPropertyValue(`border-${side.toLowerCase()}-width`)),
        style: s.borderTopStyle,
        colour: s.borderTopColor,
        shadow: s.boxShadow,
        radius: s.borderTopLeftRadius,
        scale: window.devicePixelRatio,
      };
    });
    // A browser draws a border in whole device pixels and reports what it draws: 1.5px is 1px on a
    // desktop screen at scale 1, 1.5px at scale 2, and 1.333333px (four device pixels) at scale 3.
    const drawn = `${Number((Math.floor(1.5 * figure.scale) / figure.scale).toFixed(6))}px`;
    expect(figure).toEqual({
      declared: "1.5px solid var(--text)",
      widths: [drawn, drawn, drawn, drawn],
      style: "solid",
      colour: "rgb(20, 32, 31)",
      shadow: "rgb(213, 222, 221) 5px 5px 0px 0px",
      radius: "2px",
      scale: figure.scale,
    });
    const stage = await figureOn(page).locator(".stage").evaluate((el) => {
      const s = getComputedStyle(el);
      return { image: s.backgroundImage, size: s.backgroundSize, repeat: s.backgroundRepeat };
    });
    expect(stage.image).toMatch(/^linear-gradient\(.*\), linear-gradient\(90deg, .*\)$/);
    expect(stage.size).toBe("22px 22px");
    expect(stage.repeat).toBe("repeat");
  });

  test("Next is the accent button, an on dot is the accent and 8px across, and the caption is Newsreader at 17.5px", async ({
    page,
  }) => {
    await page.goto("/kit/");
    const next = await figureOn(page)
      .getByRole("button", { name: "Next" })
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(next).toBe("rgb(200, 64, 30)");
    const dot = await figureOn(page)
      .locator('.dots [data-reached="true"]')
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return { colour: s.backgroundColor, width: s.width, height: s.height };
      });
    expect(dot).toEqual({ colour: "rgb(200, 64, 30)", width: "8px", height: "8px" });
    const caption = await figureOn(page)
      .locator("[aria-live]")
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return { family: s.fontFamily, size: s.fontSize };
      });
    expect(caption.family).toMatch(/^Newsreader/);
    expect(caption.size).toBe("17.5px");
  });

  test("is 900px wide at 1280px", async ({ page }, info) => {
    test.skip(info.project.name === "phone", "the test sets a desktop width; the phone is tested at its own width below");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/kit/");
    const box = (await figureOn(page).boundingBox())!;
    expect(box.width).toBe(900);
    // Centred on the page, whatever width a scroll bar takes.
    const pageWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(box.x).toBeCloseTo((pageWidth - 900) / 2, 0);
  });

  test("on a phone fits the screen and does not make the page scroll sideways", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "the desktop projects are tested at 1280px above");
    await page.goto("/kit/");
    const box = (await figureOn(page).boundingBox())!;
    const width = await page.evaluate(() => window.innerWidth);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
  });
});

test.describe("the hash table figures", () => {
  // The kit shows put (chains, 13 steps) and high-bits (a grid) after the frame.
  const put = (page: Page) => page.locator("figure#put[data-figure]");
  const highBits = (page: Page) => page.locator("figure#high-bits[data-figure]");
  const drawing = (figure: Locator) => figure.locator('.stage svg[role="img"]');
  const JAVA = fs
    .readFileSync(path.resolve(import.meta.dirname, "../fixtures/content/guides/hash-table/sources/ChainedHashMap.java"), "utf8")
    .split("\n");
  // Step 2 of put adds "alice" to bucket 1: a node that appears, drawn with the new node's thick stroke.
  const NEW_NODE = 'svg[role="img"] g:has(> rect[stroke-width="3"])';

  test("Next on put changes the drawing and the caption", async ({ page }) => {
    await page.goto("/kit/");
    await hydratedFigure(put(page));
    const caption = put(page).locator("[aria-live]");
    await expect(caption).toHaveText(/^Step 1 of 13put\("alice"\): hashCode\(\) is 0x05899680/);
    const before = await drawing(put(page)).innerHTML();
    await put(page).getByRole("button", { name: "Next" }).click();
    await expect(caption).toHaveText(/^Step 2 of 13Bucket 1 was empty, so "alice" becomes its only node/);
    await expect.poll(() => drawing(put(page)).innerHTML()).not.toBe(before);
  });

  test("Show code shows the line of ChainedHashMap.java each step names", async ({ page }) => {
    await page.goto("/kit/");
    await hydratedFigure(put(page));
    const show = put(page).getByRole("button", { name: "Show code" });
    await expect(show).toHaveAttribute("aria-pressed", "false");
    await expect(put(page).locator(".fig-code")).toHaveCount(0);
    await show.click();
    await expect(show).toHaveAttribute("aria-pressed", "true");
    const file = put(page).locator(".fig-code .excerpt-file");
    const current = put(page).locator(".fig-code [data-current]");
    await expect(file).toHaveText("ChainedHashMap.java, line 68");
    await expect(current).toHaveText(`Current line: 68${JAVA[67]}`);
    await put(page).getByRole("button", { name: "Next" }).click();
    await expect(file).toHaveText("ChainedHashMap.java, line 85");
    await expect(current).toHaveText(`Current line: 85${JAVA[84]}`);
  });

  test("by default a node that appears is tweened by Motion", async ({ page }) => {
    await page.goto("/kit/");
    await hydratedFigure(put(page));
    await put(page).getByRole("button", { name: "Next" }).click();
    const node = put(page).locator(NEW_NODE);
    await expect(node).toHaveCount(1);
    // Motion positions it with an inline style transform, not the plain attribute.
    expect(await node.getAttribute("transform")).toBeNull();
    await expect(node).toHaveAttribute("style", /transform/);
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("a node that appears is drawn at once in its place", async ({ page }) => {
      await page.goto("/kit/");
      await hydratedFigure(put(page));
      await put(page).getByRole("button", { name: "Next" }).click();
      await expect(put(page).locator("[aria-live] b")).toHaveText("Step 2 of 13");
      const node = put(page).locator(NEW_NODE);
      await expect(node).toHaveCount(1);
      const placed = await node.getAttribute("transform");
      expect(placed).toMatch(/^translate\([\d.]+ [\d.]+\)$/);
      expect(await node.getAttribute("style")).toBeNull();
      // Nothing in the drawing is driven by Motion, which writes its transforms as inline styles.
      await expect(put(page).locator('svg[role="img"] [style*="transform"]')).toHaveCount(0);
      // Longer than a tween: the node was already where it ends up.
      await page.waitForTimeout(1000);
      await expect(node).toHaveAttribute("transform", placed!);
    });
  });

  test("the longest key in put fits inside its node, and every other text inside its box", async ({ page }) => {
    // At the last step every key is in the table and "alice" is in the pipeline.
    await page.goto("/kit/#put-13");
    await expect(put(page).locator("[aria-live] b")).toHaveText("Step 13 of 13");
    await page.evaluate(() => document.fonts.ready);
    const boxes = await drawing(put(page)).evaluate((svg) =>
      Array.from(svg.querySelectorAll(":scope > g"))
        .filter((g) => g.querySelector(":scope > rect") && g.querySelector(":scope > text"))
        .map((g) => {
          const box = g.querySelector(":scope > rect")!.getBoundingClientRect();
          const text = g.querySelector(":scope > text")!.getBoundingClientRect();
          return { text: g.textContent!, inside: text.left >= box.left && text.right <= box.right };
        }),
    );
    const keys = ["alice", "bob", "carol", "dave"];
    expect(boxes.filter((b) => keys.includes(b.text)).map((b) => b.text).sort()).toEqual([
      "alice",
      "alice",
      "bob",
      "carol",
      "dave",
    ]);
    expect(boxes.filter((b) => !b.inside)).toEqual([]);
  });

  test("an address opens and scrolls to its figure only", async ({ page }) => {
    await page.goto("/kit/#put-2");
    await expect(put(page).locator("[aria-live] b")).toHaveText("Step 2 of 13");
    await expect(page.locator("figure#frame [aria-live] b")).toHaveText("Step 1 of 3");
    await expect(highBits(page).locator("[aria-live] b")).toHaveText("Step 1 of 32");
    await expect
      .poll(() => put(page).evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top))))
      .toBe(0);
  });

  test("#high-bits-17 opens high-bits at step 17 and leaves put at step 1", async ({ page }) => {
    await page.goto("/kit/#high-bits-17");
    await expect(highBits(page).locator("[aria-live] b")).toHaveText("Step 17 of 32");
    await expect(put(page).locator("[aria-live] b")).toHaveText("Step 1 of 13");
    await expect(highBits(page)).toBeInViewport();
  });

  // The drawing scales down to the stage's width, so a stage never scrolls and needs no focus.
  test("neither drawing makes its stage scroll sideways", async ({ page }) => {
    await page.goto("/kit/");
    for (const figure of [put(page), highBits(page)]) {
      const stage = await figure.locator(".stage").evaluate((el) => ({ scroll: el.scrollWidth, width: el.clientWidth }));
      expect(stage.scroll).toBeLessThanOrEqual(stage.width);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
  });

  test("high-bits draws the grid, and Next moves it on", async ({ page }) => {
    await page.goto("/kit/");
    await hydratedFigure(highBits(page));
    await expect(drawing(highBits(page))).toContainText("longest");
    await highBits(page).getByRole("button", { name: "Next" }).click();
    await expect(highBits(page).locator("[aria-live] b")).toHaveText("Step 2 of 32");
  });

  test("with JavaScript on, the page asks for no still", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => asked.push(new URL(request.url()).pathname));
    await page.goto("/kit/");
    await page.waitForLoadState("networkidle");
    expect(asked.filter((p) => p.startsWith("/figures/"))).toEqual([]);
  });

  // Without JavaScript the player cannot run, so the page shows each figure's still and its captions.
  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });

    test("put shows its still and every caption, and no player", async ({ page }) => {
      await page.goto("/kit/");
      const still = page.locator('img[src="/figures/hash-table/put.svg"]');
      await expect(still).toBeVisible();
      await expect(still).toHaveAttribute("alt", /^An eight-bucket hash table taking five puts/);
      await expect.poll(() => still.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      // Two players for the hash table, then the fixture part's and the homepage's at the foot of the kit.
      await expect(page.locator("[data-figure-player]")).toHaveCount(4);
      for (const player of await page.locator("[data-figure-player]").all()) await expect(player).toBeHidden();
      const captions = page.locator("ol > li[id^='put-']");
      await expect(captions).toHaveCount(13);
      await expect(captions.first()).toHaveText(/^put\("alice"\): hashCode\(\) is 0x05899680/);
    });
  });
});

test.describe("the diagrams", () => {
  const NAMES = ["Context", "Containers", "Components", "Code", "Sequence", "States"];

  /** The kit's diagram section, once Mermaid has drawn every diagram in it. */
  async function drawn(page: Page) {
    await page.goto("/kit/");
    const part = page.getByRole("region", { name: "Diagram" });
    await expect(part.locator(".mermaid-diagram svg")).toHaveCount(6);
    return part;
  }

  /** The computed style of the shape that draws the first box of a kind. */
  function shape(part: Locator, kind: string) {
    return part
      .locator(`.mermaid-diagram .node.${kind} .label-container`)
      .first()
      .evaluate((el) => {
        const drawnBy = el.tagName === "g" ? el.querySelector("path")! : el;
        const s = getComputedStyle(drawnBy);
        return { fill: s.fill, stroke: s.stroke, width: s.strokeWidth, dash: s.strokeDasharray, rx: s.rx };
      });
  }

  test("draws each of the six, titled with its level, with no source left showing", async ({ page }) => {
    const part = await drawn(page);
    await expect(part.locator("pre.mermaid-source")).toHaveCount(0);
    // Each type draws its title in its own way (the sequence diagram's text has no class), so read the whole drawing.
    const texts = await part.locator(".mermaid-diagram svg").evaluateAll((svgs) => svgs.map((svg) => svg.textContent!));
    texts.forEach((text, i) => expect(text).toContain(`${NAMES[i]}: `));
  });

  test("dashes an external box and draws every kind on a card with a 1.5px edge in the text colour", async ({ page }) => {
    const part = await drawn(page);
    for (const kind of ["person", "internal", "external", "store", "queue"]) {
      const s = await shape(part, kind);
      expect(s.stroke, kind).toBe("rgb(20, 32, 31)");
      expect(s.width, kind).toBe("1.5px");
    }
    expect((await shape(part, "external")).dash).toBe("5px, 5px");
    expect((await shape(part, "internal")).dash).toBe("none");
    expect(await shape(part, "internal")).toMatchObject({ fill: "rgb(253, 254, 254)", rx: "2px" });
    expect((await shape(part, "external")).fill).toBe("rgb(253, 254, 254)");
  });

  test("tints a store with term 2, a queue with term 4 and a person with term 1", async ({ page }) => {
    const part = await drawn(page);
    expect((await shape(part, "store")).fill).toBe("rgb(221, 233, 241)");
    expect((await shape(part, "queue")).fill).toBe("rgb(235, 227, 242)");
    expect((await shape(part, "person")).fill).toBe("rgb(247, 227, 216)");
  });

  test("sets edge labels in Plex Sans on the page's background", async ({ page }) => {
    const part = await drawn(page);
    const label = await part
      .locator(".mermaid-diagram .edgeLabel")
      .filter({ hasText: "sends the bet slip" })
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return { font: s.fontFamily, background: s.backgroundColor };
      });
    // Chromium quotes a family name with spaces, WebKit does not.
    expect(label.font).toMatch(/^"?IBM Plex Sans"?,/);
    expect(label.background).toBe("rgb(246, 248, 248)");
  });

  test("shows a chart Mermaid cannot read as its source, marked failed, and still draws the rest", async ({ page }) => {
    await page.route("**/kit/", async (route) => {
      const response = await route.fetch();
      // Both the HTML and the data React hydrates from carry the chart, so change every copy.
      const body = (await response.text()).replaceAll("stateDiagram-v2", "notadiagram");
      await route.fulfill({ response, body });
    });
    await page.goto("/kit/");
    const part = page.getByRole("region", { name: "Diagram" });
    const failed = part.locator('pre.mermaid-source[data-mermaid="failed"]');
    await expect(failed).toHaveCount(1);
    await expect(failed).toContainText("notadiagram");
    await expect(failed).toContainText("pending --> accepted: the stake is reserved");
    await expect(part.locator(".mermaid-diagram svg")).toHaveCount(5);
    await expect(page.getByText("Syntax error in text")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kit");
  });

  test("leaves Mermaid out of a page with no diagram, and loads it only where one is drawn", async ({ page }) => {
    const scripts: Promise<string>[] = [];
    page.on("response", (response) => {
      if (response.request().resourceType() === "script") scripts.push(response.text());
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect((await Promise.all(scripts)).some((js) => js.includes("flowchart-v2"))).toBe(false);
    await drawn(page);
    expect((await Promise.all(scripts)).some((js) => js.includes("flowchart-v2"))).toBe(true);
  });

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });

    test("shows each diagram's source as readable text, and draws none", async ({ page }) => {
      await page.goto("/kit/");
      const part = page.getByRole("region", { name: "Diagram" });
      const sources = part.locator("pre.mermaid-source");
      await expect(sources).toHaveCount(6);
      await expect(sources.first()).toContainText('title: "Context: sportsbook bet placement"');
      await expect(sources.last()).toContainText("pending --> accepted: the stake is reserved");
      for (const source of await sources.all()) await expect(source).toBeVisible();
      await expect(part.locator("svg")).toHaveCount(0);
    });
  });
});

test.describe("the guide pages", () => {
  // From the foot of the site header to the top of the page head's first line: the h1 on /guides/, the kicker
  // above the title on a series page.
  const gapUnderHeader = (page: Page) =>
    page.evaluate(() => {
      const header = document.querySelector("body > header")!.getBoundingClientRect();
      const first = document.querySelector("main h1")!.closest("main")!.querySelector("h1, .kicker")!;
      return first.getBoundingClientRect().top - header.bottom;
    });

  test("/guides/ leaves the same space above its h1 as a series page above its head", async ({ page }) => {
    await page.goto("/guides/lucene/");
    const series = await gapUnderHeader(page);
    await page.goto("/guides/");
    const index = await gapUnderHeader(page);
    expect(series).toBeGreaterThanOrEqual(56);
    expect(index).toBe(series);
  });

  // The kit ends with the fixture's first part, laid out as its guide page would be.
  const part = (page: Page) => page.locator("section[aria-labelledby='kit-a-part-page']");
  const partFigure = (page: Page) => part(page).locator("figure#part-put[data-figure]");

  test("the kit's part shows its kicker in the accent, 12.5px, weight 600, in capitals", async ({ page }) => {
    await page.goto("/kit/");
    const kicker = part(page).locator("article .kicker");
    await expect(kicker).toHaveText("An example series · Part 1");
    const style = await kicker.evaluate((el) => {
      const s = getComputedStyle(el);
      return { colour: s.color, size: s.fontSize, weight: s.fontWeight, transform: s.textTransform };
    });
    expect(style).toEqual({ colour: "rgb(200, 64, 30)", size: "12.5px", weight: "600", transform: "uppercase" });
  });

  test("the kit's part has a figure that steps", async ({ page }) => {
    await page.goto("/kit/");
    await hydratedFigure(partFigure(page));
    const label = partFigure(page).locator("[aria-live] b");
    await expect(label).toHaveText(/^Step 1 of \d+$/);
    await partFigure(page).getByRole("button", { name: "Next" }).click();
    await expect(label).toHaveText(/^Step 2 of \d+$/);
    // Its address is its own: the hash table's put, earlier on the page, stays where it was.
    await expect(page).toHaveURL(/#part-put-2$/);
    await expect(page.locator("figure#put[data-figure] [aria-live] b")).toHaveText("Step 1 of 13");
  });

  test("the kit's part ends with Next, naming the next part", async ({ page }) => {
    await page.goto("/kit/");
    const nav = part(page).getByRole("navigation", { name: "Parts of this series" });
    const next = nav.getByRole("link");
    await expect(next).toHaveCount(1);
    await expect(next).toHaveText("Next The second part of the example series");
    await expect(next).toHaveAttribute("rel", "next");
    await expect(part(page).getByRole("link", { name: "Spotted a mistake? Tell me." })).toHaveAttribute(
      "href",
      "https://github.com/wrightm/wrightm.github.io/issues/new?title=Mistake%20in%3A%20The%20first%20part%20of%20the%20example%20series",
    );
  });

  test("the text column is 720px and a figure 900px at 1280px, and on a phone both fit the screen", async ({ page }, info) => {
    if (info.project.name !== "phone") await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/kit/");
    const column = (await page.locator("main.wrap").boundingBox())!;
    const figure = (await partFigure(page).boundingBox())!;
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    if (info.project.name === "phone") {
      expect(column.x).toBeGreaterThanOrEqual(0);
      expect(column.x + column.width).toBeLessThanOrEqual(width);
      expect(figure.x).toBeGreaterThanOrEqual(0);
      expect(figure.x + figure.width).toBeLessThanOrEqual(width);
    } else {
      expect(column.width).toBe(720);
      expect(figure.width).toBe(900);
      expect(figure.x).toBeCloseTo((width - 900) / 2, 0);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
  });

  test("series cards sit two to a row at 1280px and one to a row on a phone", async ({ page }, info) => {
    const phone = info.project.name === "phone";
    if (!phone) await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/kit/");
    const cards = page.locator("section[aria-labelledby='kit-series-card'] .series-card");
    await expect(cards).toHaveCount(2);
    const [a, b] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
    if (phone) {
      expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
      expect(b.x).toBe(a.x);
    } else {
      expect(b.y).toBe(a.y);
      expect(b.x).toBeGreaterThan(a.x + a.width);
      expect(b.width).toBe(a.width);
    }
    await page.goto("/guides/");
    const columns = await page
      .locator(".series-grid")
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    expect(columns).toBe(phone ? 1 : 2);
  });

  test("the guides page leads from the series card to the series' page, which says no part is published", async ({
    page,
  }) => {
    await page.goto("/guides/");
    await expect(page.locator("h1")).toHaveText("Guides");
    await page.getByRole("link", { name: "The Definitive Guide to Lucene" }).click();
    await expect(page).toHaveURL(/\/guides\/lucene\/$/);
    await expect(page.locator("h1")).toHaveText("The Definitive Guide to Lucene");
    await expect(page.getByText("No part has been published yet.")).toBeVisible();
    await expect(page).toHaveTitle("The Definitive Guide to Lucene · Michael Wright");
  });

  test("the guides page lists the hash map as a standalone guide, and leads to its page", async ({ page }) => {
    await page.goto("/guides/");
    const standalone = page.getByRole("region", { name: "Standalone guides" });
    await expect(standalone.getByRole("listitem")).toHaveCount(1);
    await standalone.getByRole("link", { name: "Hash map: from a list of pairs to java.util.HashMap" }).click();
    await expect(page).toHaveURL(/\/guides\/hash-map\/$/);
    await expect(page.locator("h1")).toHaveText("Hash map: from a list of pairs to java.util.HashMap");
    await expect(page).toHaveTitle("Hash map: from a list of pairs to java.util.HashMap · Michael Wright");
  });

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });

    test("the kit's part shows its figure's still", async ({ page }) => {
      await page.goto("/kit/");
      const still = part(page).locator('img[src="/figures/example/first-part/put.svg"]');
      await expect(still).toBeVisible();
      await expect.poll(() => still.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      await expect(part(page).locator("ol > li[id^='part-put-']").first()).toBeVisible();
    });
  });
});

test.describe("the hash map guide", () => {
  const URL_PATH = "/guides/hash-map/";
  const SITE = "https://wrightm.github.io";
  const PROVENANCE = JSON.parse(
    fs.readFileSync(path.resolve(import.meta.dirname, "../content/guides/hash-map/provenance.json"), "utf8"),
  ) as { repo: string; commit: string };
  const figure = (page: Page, name: string) => page.locator(`figure#${name}[data-figure]`);

  test("has three figures, put, resize and high-bits, with 13, 43 and 32 steps", async ({ page }) => {
    await page.goto(URL_PATH);
    const figures = await page
      .locator("figure[data-figure]")
      .evaluateAll((els) => els.map((el) => [el.id, el.getAttribute("data-steps")]));
    expect(figures).toEqual([
      ["put", "13"],
      ["resize", "43"],
      ["high-bits", "32"],
    ]);
  });

  test("draws its Mermaid diagram, with no source left showing", async ({ page }) => {
    await page.goto(URL_PATH);
    const diagram = page.locator(".prose .mermaid-diagram svg");
    await expect(diagram).toHaveCount(1);
    await expect(page.locator(".prose pre.mermaid-source")).toHaveCount(0);
    await expect(diagram).toContainText("carol → 27");
    await expect(diagram).toContainText("table (length 8)");
  });

  // At 1280 in Chrome and Safari, and on the phone: each project runs these.
  test("leaves every table a table, in a named region reached by Tab, names every code block, and breaks no WCAG rule there", async ({
    page,
  }) => {
    await page.goto(URL_PATH);
    // Wait for the diagram, so its source has gone and only the article's own code blocks are left.
    await expect(page.locator(".prose .mermaid-diagram svg")).toHaveCount(1);
    const tables = await page.locator(".prose table").evaluateAll((els) =>
      els.map((table) => ({
        display: getComputedStyle(table).display,
        region: table.parentElement!.matches('[data-scroll="table"][role="region"][tabindex="0"][aria-label^="Table: "]'),
      })),
    );
    expect(tables).toEqual(Array(4).fill({ display: "table", region: true }));
    await expect(page.locator(".prose").getByRole("table")).toHaveCount(4);
    const code = await page
      .locator(".prose pre")
      .evaluateAll((els) => els.map((pre) => pre.matches('[data-scroll="code"][role="region"][tabindex="0"][aria-label^="Code block"]')));
    expect(code).toEqual(Array(5).fill(true));
    const { violations } = await new AxeBuilder({ page })
      .include(".prose [data-scroll]")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => ({ rule: v.id, targets: v.nodes.map((node) => node.target.join(" ")) }))).toEqual([]);
  });

  test("keeps every piece of code inside a table on one line", async ({ page }) => {
    await page.goto(URL_PATH);
    const code = await page
      .locator(".prose :is(td, th) code")
      .evaluateAll((els) => els.map((el) => ({ text: el.textContent, lines: el.getClientRects().length })));
    expect(code).toHaveLength(29);
    expect(code.filter((c) => c.lines !== 1)).toEqual([]);
  });

  test("does not scroll sideways at 360 wide, with its tables kept whole", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(URL_PATH);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    const broken = await page
      .locator(".prose :is(td, th) code")
      .evaluateAll((els) => els.filter((el) => el.getClientRects().length !== 1).map((el) => el.textContent));
    expect(broken).toEqual([]);
  });

  test("marks its bulleted lists with discs and its numbered lists with numbers, indented, in the body's type", async ({ page }) => {
    await page.goto(URL_PATH);
    const look = (selector: string) =>
      page.locator(selector).first().evaluate((list) => {
        const s = getComputedStyle(list);
        const p = getComputedStyle(document.querySelector(".prose > p")!);
        const item = list.querySelector("li")!;
        return {
          marker: s.listStyleType,
          position: s.listStylePosition,
          indented: item.getBoundingClientRect().left - list.parentElement!.getBoundingClientRect().left > 0,
          sameType: [s.fontSize, s.lineHeight].join() === [p.fontSize, p.lineHeight].join(),
          spacing: [s.marginTop, s.marginBottom].join() === [p.marginTop, p.marginBottom].join(),
        };
      });
    const expected = { position: "outside", indented: true, sameType: true, spacing: true };
    expect(await look(".prose > ul")).toEqual({ marker: "disc", ...expected });
    expect(await look(".prose > ol")).toEqual({ marker: "decimal", ...expected });
  });

  test("#resize-17 opens resize at step 17 and leaves put at step 1", async ({ page }) => {
    await page.goto(`${URL_PATH}#resize-17`);
    await expect(figure(page, "resize").locator("[aria-live] b")).toHaveText("Step 17 of 43");
    await expect(figure(page, "put").locator("[aria-live] b")).toHaveText("Step 1 of 13");
    await expect(figure(page, "resize")).toBeInViewport();
  });

  test("links to the learning repo only at the commit its figures were recorded from", async ({ page }) => {
    await page.goto(URL_PATH);
    const repo = `https://github.com/${PROVENANCE.repo}/`;
    const links = await page.$$eval("a[href]", (as) => as.map((a) => (a as HTMLAnchorElement).href));
    const toRepo = links.filter((href) => href.startsWith(repo));
    expect(toRepo.length).toBeGreaterThan(0);
    const pinned = [`${repo}blob/${PROVENANCE.commit}/`, `${repo}tree/${PROVENANCE.commit}/`];
    expect(toRepo.filter((href) => !pinned.some((start) => href.startsWith(start)))).toEqual([]);
  });

  test("names its own address as canonical, and its share image is a PNG in out/", async ({ page, request }) => {
    await page.goto(URL_PATH);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}${URL_PATH}`);
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(image).toBe(`${SITE}/og/hash-map/image.png`);
    const file = path.resolve(import.meta.dirname, "..", "out", new URL(image!).pathname.slice(1));
    const png = fs.readFileSync(file);
    expect(png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    const served = await request.get(new URL(image!).pathname);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toBe("image/png");
  });

  test("carries its JSON-LD: an Article headlined with its title", async ({ page }) => {
    await page.goto(URL_PATH);
    const json = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(json).toMatchObject({
      "@type": "Article",
      headline: "Hash map: from a list of pairs to java.util.HashMap",
      datePublished: "2026-11-18",
      image: `${SITE}/og/hash-map/image.png`,
    });
  });
});

test.describe("the kit's homepage", () => {
  const home = (page: Page) => page.locator("section[aria-labelledby='kit-homepage']");

  test("shows the latest guide's figure, which steps on Next", async ({ page }) => {
    await page.goto("/kit/");
    const figure = home(page).locator("figure#home-put[data-figure]");
    await expect(figure).toBeVisible();
    await hydratedFigure(figure);
    await figure.getByRole("button", { name: "Next" }).click();
    await expect(page).toHaveURL(/#home-put-2$/);
  });

  test("keeps the figure and its link inside the viewport, with no sideways scroll", async ({ page }) => {
    await page.goto("/kit/");
    const figure = home(page).locator("figure#home-put[data-figure]");
    const link = figure.getByRole("link", { name: "Read the part →" });
    await expect(link).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    for (const box of [await figure.boundingBox(), await link.boundingBox()]) {
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test("has sections for the latest guide, popular and series, and no h1 of its own", async ({ page }) => {
    await page.goto("/kit/");
    await expect(home(page).getByRole("region", { name: "Latest guide" })).toBeVisible();
    await expect(home(page).getByRole("region", { name: "Popular on LinkedIn" })).toBeVisible();
    await expect(home(page).getByRole("region", { name: "Series" })).toBeVisible();
    await expect(home(page).locator("h1")).toHaveCount(0);
  });
});

test.describe("the homepage", () => {
  test("has the hero, then the hash map as the latest guide, then Series with Lucene in progress, and no popular list yet", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText("Physicist turned engineer. I take hard systems apart and show how they work.");
    await expect(page.locator(".hero p")).toHaveText(
      "Senior Staff Software Engineer @ FanDuel. I used to search for the Higgs boson at CERN. Now I contribute to open source, build distributed systems and write guides you can step through.",
    );
    const latest = page.getByRole("region", { name: "Latest guide" });
    await expect(latest.locator("h2")).toHaveText("Hash map: from a list of pairs to java.util.HashMap");
    const figure = latest.locator("figure#put[data-figure]");
    await expect(figure).toHaveAttribute("data-steps", "13");
    await expect(figure.getByRole("link", { name: "Read the guide →" })).toHaveAttribute("href", "/guides/hash-map/");
    await hydratedFigure(figure);
    await figure.getByRole("button", { name: "Next" }).click();
    await expect(figure.locator("[aria-live] b")).toHaveText("Step 2 of 13");
    await expect(page.getByRole("region", { name: "Popular on LinkedIn" })).toHaveCount(0);
    const series = page.getByRole("region", { name: "Series" });
    await expect(series).toContainText("In progress, first part coming");
    await expect(page.locator("main")).not.toContainText(/opensearch/i);
  });

  test("lays the hero's lead out under the headline, at most 34em wide", async ({ page }) => {
    await page.goto("/");
    const lead = await page.locator(".hero p").evaluate((el) => ({ size: getComputedStyle(el).fontSize, width: el.getBoundingClientRect().width }));
    expect(lead.size).toBe("19.25px");
    expect(lead.width).toBeLessThanOrEqual(34 * 19.25 + 1);
  });
});

test.describe("the about page", () => {
  test("shows the about text in the text column: the headline and the lead", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/about/");
    await expect(page.locator("h1")).toHaveText("About");
    await expect(page.locator(".prose p")).toHaveText([
      "Physicist turned engineer. I take hard systems apart and show how they work.",
      "Senior Staff Software Engineer @ FanDuel. I used to search for the Higgs boson at CERN. Now I contribute to open source, build distributed systems and write guides you can step through.",
    ]);
    expect((await page.locator("main.wrap").boundingBox())?.width).toBe(720);
  });
});

test.describe("what search engines and readers of feeds see", () => {
  const SITE = "https://wrightm.github.io";

  for (const url of ["/", "/guides/", "/guides/lucene/", "/guides/hash-map/", "/about/"]) {
    test(`${url} names its own address as canonical, and links to the feed`, async ({ page }) => {
      await page.goto(url);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}${url}`);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      await expect(page.locator('link[rel="alternate"][type="application/atom+xml"]')).toHaveAttribute("href", `${SITE}/feed.xml`);
    });
  }

  test("the kit and the not-found page have no canonical address", async ({ page }) => {
    await page.goto("/kit/");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await page.goto("/404/");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });

  test("/feed.xml is an Atom feed with the hash map as its one entry, dated by it", async ({ request }) => {
    const response = await request.get("/feed.xml");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toMatch(/xml/);
    const xml = await response.text();
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
    expect(xml.match(/<entry>/g)).toHaveLength(1);
    expect(xml).toContain(`<id>${SITE}/guides/hash-map/</id>`);
    expect(xml).toContain("<title>Hash map: from a list of pairs to java.util.HashMap</title>");
    expect(xml.match(/<updated>[^<]*<\/updated>/g)).toEqual(["<updated>2026-11-18T00:00:00Z</updated>", "<updated>2026-11-18T00:00:00Z</updated>"]);
    expect(fs.readFileSync(path.resolve(import.meta.dirname, "..", "out", "feed.xml"), "utf8")).toBe(xml);
  });

  test("/sitemap.xml lists the pages, and not the kit", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    for (const url of ["/", "/guides/", "/about/", "/guides/lucene/", "/guides/hash-map/"]) expect(xml).toContain(`<loc>${SITE}${url}</loc>`);
    expect(xml).not.toContain("/kit/");
  });

  test("/robots.txt allows everything but the kit and names the sitemap", async ({ request }) => {
    const text = await (await request.get("/robots.txt")).text();
    expect(text).toContain("Disallow: /kit/");
    expect(text).toContain("Allow: /");
    expect(text).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });
});
