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

test.describe("the hidden answer", () => {
  // The kit's two hidden answers, one after the other: the experiment's predict-first question, its
  // answer (a table among it) behind it, then a short second question.
  const part = (page: Page) => page.locator("section[aria-labelledby='kit-hidden-answer']");
  const parts = (page: Page) => {
    const blocks = part(page).locator("details");
    const details = blocks.first();
    return { blocks, details, summary: details.locator(":scope > summary"), answer: details.locator(":scope > p").first(), table: details.locator("table") };
  };

  // A colour as computed, `rgb(r, g, b)`, to its WCAG contrast against another.
  const contrastOf = (a: string, b: string) => {
    const luminance = (css: string) => {
      const [r, g, b] = css.match(/\d+(\.\d+)?/g)!.slice(0, 3).map((c) => {
        const v = Number(c) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light! + 0.05) / (dark! + 0.05);
  };

  // The row and its button as rendered. The button's centre should sit at the row's right edge less
  // half the button, level with the middle of the question's first line; the question's lines are the
  // client rects of the summary's text, which leave out the pseudo-element. The colours are read from
  // a screenshot of the summary: the glyph is the sample near that centre farthest from the fill, the
  // fill is sampled halfway out along a diagonal (clear of both bars), the page just left of the
  // circle, and the edge at the circle's right-hand rim. The button's drawn box is where the pixels
  // stop being the page, along a line across that centre and a line down through it.
  const buttonOf = async (summary: Locator) => {
    await summary.scrollIntoViewIfNeeded();
    const shape = await summary.evaluate((el) => {
      const box = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
      const row = box(el.getBoundingClientRect());
      const after = getComputedStyle(el, "::after");
      const [width, height] = [parseFloat(after.width), parseFloat(after.height)];
      const range = document.createRange();
      range.selectNodeContents(el);
      const lines = [...range.getClientRects()].map(box);
      const centre = { x: row.right - width / 2, y: (lines[0]!.top + lines[0]!.bottom) / 2 };
      return {
        row,
        details: box(el.parentElement!.getBoundingClientRect()),
        lines,
        centre,
        position: getComputedStyle(el).position,
        fontSize: parseFloat(getComputedStyle(el).fontSize),
        button: { width, height, radius: after.borderRadius, fill: after.backgroundColor },
      };
    });
    const png = (await summary.screenshot({ animations: "disabled" })).toString("base64");
    const { centre, row, button } = shape;
    const at = { x: centre.x - row.left, y: centre.y - row.top };
    const near = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].flatMap((dx) => [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((dy) => ({ x: at.x + dx, y: at.y + dy })));
    const rim = [0.5, 1, 1.5, 2].map((inset) => ({ x: at.x + button.width / 2 - inset, y: at.y }));
    const STEP = 0.25;
    const across = Array.from({ length: Math.floor((button.width * 1.25) / STEP) }, (_, i) => ({ x: at.x - button.width * 0.75 + i * STEP, y: at.y }));
    // Both lines reach three quarters of a button either side of its centre, past its rim and short of
    // the question; the line down starts below the row's top hairline, which the screenshot's first
    // pixel row can catch.
    const top = Math.max(at.y - button.height * 0.75, 2);
    const down = Array.from({ length: Math.floor((at.y + button.height * 0.75 - top) / STEP) }, (_, i) => ({ x: at.x, y: top + i * STEP }));
    const samples = await summary.page().evaluate(
      async ({ png, width, points }) => {
        const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const canvas = document.createElement("canvas");
        [canvas.width, canvas.height] = [bitmap.width, bitmap.height];
        const context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        const scale = bitmap.width / width;
        return points.map((group) =>
          group.map(({ x, y }) => {
            const [r, g, b] = context.getImageData(Math.floor(x * scale), Math.floor(y * scale), 1, 1).data;
            return `rgb(${r}, ${g}, ${b})`;
          }),
        );
      },
      {
        png,
        width: row.width,
        points: [[{ x: at.x + button.width / 4, y: at.y + button.height / 4 }], [{ x: at.x - button.width * 0.6, y: at.y }], near, rim, across, down],
      },
    );
    const [[fill], [outside], around, edges, acrossColours, downColours] = samples as [[string], [string], string[], string[], string[], string[]];
    const farthest = (from: string, colours: string[]) => colours.reduce((best, c) => (contrastOf(c, from) > contrastOf(best, from) ? c : best));
    // The first and last sample along a line that is not the page, in CSS pixels from the row's corner.
    const extent = (points: { x: number; y: number }[], colours: string[], axis: "x" | "y") => {
      const drawn = colours.flatMap((c, i) => (closeTo(c, outside!) ? [] : [points[i]![axis]]));
      return { from: Math.min(...drawn), to: Math.max(...drawn) + STEP };
    };
    const [x, y] = [extent(across, acrossColours, "x"), extent(down, downColours, "y")];
    const drawn = { width: x.to - x.from, height: y.to - y.from, centre: { x: (x.from + x.to) / 2, y: (y.from + y.to) / 2 } };
    return { ...shape, drawn, pixels: { fill: fill!, outside: outside!, glyph: farthest(fill!, around), edge: farthest(outside!, edges) } };
  };

  // Two rendered colours, `rgb(r, g, b)`, within a few steps of each other on every channel.
  const closeTo = (a: string, b: string) => {
    const [x, y] = [a, b].map((c) => c.match(/\d+/g)!.slice(0, 3).map(Number));
    return x!.every((v, i) => Math.abs(v - y![i]!) <= 4);
  };

  test("keeps its answer out of sight until the summary is clicked, and hides it again on a second click", async ({ page }) => {
    await page.goto("/kit/");
    const { blocks, details, summary, answer, table } = parts(page);
    await expect(blocks).toHaveCount(2);
    await expect(summary).toBeVisible();
    await expect(answer).toBeHidden();
    await expect(table).toBeHidden();
    await summary.click();
    await expect(details).toHaveAttribute("open", "");
    await expect(answer).toBeVisible();
    await expect(table).toBeVisible();
    await summary.click();
    await expect(details).not.toHaveAttribute("open");
    await expect(answer).toBeHidden();
  });

  test("opens on Enter and closes on Space from the summary", async ({ page }) => {
    await page.goto("/kit/");
    const { details, summary, answer } = parts(page);
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(details).toHaveAttribute("open", "");
    await expect(answer).toBeVisible();
    await page.keyboard.press("Space");
    await expect(details).not.toHaveAttribute("open");
    await expect(answer).toBeHidden();
  });

  test("shows the site's focus ring on the summary when Tab reaches it, unclipped by any box around it", async ({ page, browserName }) => {
    // Safari's Tab reaches only text fields by default; Option-Tab reaches every control.
    const [back, forward] = browserName === "webkit" ? ["Alt+Shift+Tab", "Alt+Tab"] : ["Shift+Tab", "Tab"];
    await page.goto("/kit/");
    const { summary } = parts(page);
    await summary.focus();
    await page.keyboard.press(back);
    await page.keyboard.press(forward);
    const ring = await summary.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        focused: document.activeElement === el,
        visible: el.matches(":focus-visible"),
        outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`,
        // Every ancestor up to the body that clips, and does not hold the ring's whole outline box.
        clipped: (() => {
          const ring = el.getBoundingClientRect();
          const reach = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
          const clips: string[] = [];
          for (let box = el.parentElement; box && box !== document.documentElement; box = box.parentElement) {
            const c = getComputedStyle(box);
            if (c.overflowX === "visible" && c.overflowY === "visible") continue;
            const r = box.getBoundingClientRect();
            const inside = ring.left - reach >= r.left && ring.right + reach <= r.right && ring.top - reach >= r.top && ring.bottom + reach <= r.bottom;
            if (!inside) clips.push(`${box.tagName.toLowerCase()}.${box.className}`);
          }
          return clips;
        })(),
      };
    });
    expect(ring).toEqual({ focused: true, visible: true, outline: "solid 2px rgb(200, 64, 30)", clipped: [] });
  });

  test("closed, is a row between two lines in the rule colour: the question in the body's typeface a step larger, a round plus button on its right", async ({ page }) => {
    await page.goto("/kit/");
    const { details, summary } = parts(page);
    const look = await summary.evaluate((el) => {
      const s = getComputedStyle(el);
      const block = getComputedStyle(el.parentElement!);
      return {
        font: s.fontFamily,
        sameFont: s.fontFamily === getComputedStyle(document.body).fontFamily,
        weight: s.fontWeight,
        larger: parseFloat(s.fontSize) > parseFloat(getComputedStyle(document.body).fontSize),
        cursor: s.cursor,
        listStyle: s.listStyleType,
        top: `${block.borderTopStyle} ${block.borderTopWidth} ${block.borderTopColor}`,
        bottom: `${block.borderBottomStyle} ${block.borderBottomWidth} ${block.borderBottomColor}`,
      };
    });
    expect(look).toEqual({
      font: expect.stringMatching(/^"?IBM Plex Sans"?,/),
      sameFont: true,
      weight: "500",
      larger: true,
      cursor: "pointer",
      listStyle: "none",
      top: "solid 1px rgb(213, 222, 221)",
      bottom: "solid 1px rgb(213, 222, 221)",
    });
    const { row, details: box, button, lines, centre, position, fontSize, pixels } = await buttonOf(summary);
    // No marker of the browser's own: the question's first line starts at the row's left edge.
    expect(lines[0]!.left - row.left).toBeLessThan(1);
    // The button renders: a round box about 2em across, anchored to the summary itself.
    expect(position).toBe("relative");
    expect(button.radius).toBe("50%");
    expect(button.width).toBe(button.height);
    expect(button.width / fontSize).toBeGreaterThanOrEqual(1.6);
    expect(button.width / fontSize).toBeLessThanOrEqual(2.4);
    // Where its centre should be, the page shows its fill (the grid tint, not the page) and a glyph on it.
    expect(button.fill).toBe("rgb(231, 238, 237)");
    expect(closeTo(pixels.fill, button.fill)).toBe(true);
    expect(closeTo(pixels.fill, pixels.outside)).toBe(false);
    // That point is in the row, right of the question and clear of every line of it.
    for (const line of lines) {
      expect(line.right).toBeLessThan(centre.x - button.width / 2);
      expect(centre.x >= line.left && centre.x <= line.right && centre.y >= line.top && centre.y <= line.bottom).toBe(false);
    }
    expect(centre.x + button.width / 2).toBeLessThanOrEqual(box.right + 0.5);
    expect(centre.y - button.height / 2).toBeGreaterThanOrEqual(box.top);
    expect(centre.y + button.height / 2).toBeLessThanOrEqual(box.bottom);
    await expect(details).not.toHaveAttribute("open");
  });

  test("open, fills the button with the accent and opens the answer under the question, in the body colour, lined up with its left edge", async ({ page }) => {
    await page.goto("/kit/");
    const { summary, answer } = parts(page);
    const closed = await buttonOf(summary);
    await summary.click();
    await expect(answer).toBeVisible();
    const open = await buttonOf(summary);
    expect(open.button.fill).toBe("rgb(200, 64, 30)");
    expect(closeTo(open.pixels.fill, "rgb(200, 64, 30)")).toBe(true);
    expect(closeTo(open.pixels.fill, closed.pixels.fill)).toBe(false);
    const place = await answer.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, colour: getComputedStyle(el).color, body: getComputedStyle(document.body).color };
    });
    expect(place.top).toBeGreaterThanOrEqual(open.row.bottom);
    expect(Math.abs(place.left - open.row.left)).toBeLessThan(0.5);
    expect(place.colour).toBe(place.body);
  });

  test("draws its plus and minus at 3:1 or more against the button, and the open button at 3:1 against the page", async ({ page }) => {
    await page.goto("/kit/");
    const { summary, answer } = parts(page);
    const closed = await buttonOf(summary);
    await summary.click();
    await expect(answer).toBeVisible();
    const open = await buttonOf(summary);
    expect(contrastOf(closed.pixels.glyph, closed.pixels.fill)).toBeGreaterThanOrEqual(3);
    expect(contrastOf(open.pixels.glyph, open.pixels.fill)).toBeGreaterThanOrEqual(3);
    expect(contrastOf(open.pixels.fill, open.pixels.outside)).toBeGreaterThanOrEqual(3);
  });

  test("toggles on a click at the button's centre", async ({ page }) => {
    await page.goto("/kit/");
    const { details, summary, answer } = parts(page);
    const { centre } = await buttonOf(summary);
    await page.mouse.click(centre.x, centre.y);
    await expect(details).toHaveAttribute("open", "");
    await expect(answer).toBeVisible();
    await page.mouse.click(centre.x, centre.y);
    await expect(details).not.toHaveAttribute("open");
  });

  test("in forced colours, keeps a glyph on the button, closed and open, and an edge round it, at the button's own size and place", async ({ page }) => {
    await page.goto("/kit/");
    const { summary, answer } = parts(page);
    const plainClosed = await buttonOf(summary);
    await summary.click();
    await expect(answer).toBeVisible();
    const plain = { closed: plainClosed, open: await buttonOf(summary) };
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/kit/");
    test.skip(!(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)), "this engine does not emulate forced colours");
    const closed = await buttonOf(summary);
    await summary.click();
    await expect(answer).toBeVisible();
    const open = await buttonOf(summary);
    for (const [state, forced] of [["closed", closed], ["open", open]] as const) {
      expect(contrastOf(forced.pixels.glyph, forced.pixels.fill), `${state} glyph`).toBeGreaterThanOrEqual(3);
      expect(contrastOf(forced.pixels.edge, forced.pixels.outside), `${state} edge`).toBeGreaterThanOrEqual(3);
      // The edge sits on the button's own outline: same drawn size and centre as without forced colours.
      const before = plain[state].drawn;
      expect(Math.abs(forced.drawn.width - before.width), `${state} width`).toBeLessThanOrEqual(1);
      expect(Math.abs(forced.drawn.height - before.height), `${state} height`).toBeLessThanOrEqual(1);
      expect(Math.abs(forced.drawn.centre.x - before.centre.x), `${state} centre x`).toBeLessThanOrEqual(1);
      expect(Math.abs(forced.drawn.centre.y - before.centre.y), `${state} centre y`).toBeLessThanOrEqual(1);
    }
  });

  test("shares one line between two blocks one after the other, not a doubled one", async ({ page }) => {
    await page.goto("/kit/");
    const { blocks } = parts(page);
    const join = await blocks.evaluateAll(([first, second]) => {
      const [a, b] = [first!.getBoundingClientRect(), second!.getBoundingClientRect()];
      return {
        lines: parseFloat(getComputedStyle(first!).borderBottomWidth) + parseFloat(getComputedStyle(second!).borderTopWidth),
        gap: b.top - a.bottom,
      };
    });
    // One line's width between them, and the second row starts where the first ends.
    expect(join.lines).toBe(1);
    expect(join.gap).toBe(0);
  });

  test("on a phone, wraps a long question clear of the button", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "the question fits on one line at desktop widths");
    await page.goto("/kit/");
    const { button, lines, centre, pixels } = await buttonOf(parts(page).summary);
    expect(new Set(lines.map((line) => line.top)).size).toBeGreaterThan(1);
    expect(closeTo(pixels.fill, button.fill)).toBe(true);
    for (const line of lines) expect(line.right).toBeLessThan(centre.x - button.width / 2);
  });

  test("opened, trims the top margin of what follows the summary and the bottom margin of the last element, and of nothing else", async ({ page }) => {
    await page.goto("/kit/");
    const { details, summary } = parts(page);
    await summary.click();
    await expect(parts(page).table).toBeVisible();
    // Each child's margins inside the block, beside the margins a copy of it takes in the prose
    // around the block. A list is added after the table, since a list is the first of its kind there
    // without being the first child, and nothing above it has a bottom margin to keep a gap.
    const gaps = await details.evaluate((el) => {
      const list = document.createElement("ul");
      list.innerHTML = "<li>a list after the table</li>";
      el.querySelector(":scope > [data-scroll=table]")!.after(list);
      const measured = [...el.children]
        .filter((child) => child.tagName !== "SUMMARY")
        .map((child) => {
          const copy = child.cloneNode(true) as Element;
          el.parentElement!.append(copy);
          const prose = { top: getComputedStyle(copy).marginTop, bottom: getComputedStyle(copy).marginBottom };
          copy.remove();
          const kind = child.tagName.toLowerCase() + (child.hasAttribute("data-scroll") ? `[data-scroll=${child.getAttribute("data-scroll")}]` : "");
          return { kind, top: getComputedStyle(child).marginTop, bottom: getComputedStyle(child).marginBottom, prose };
        });
      list.remove();
      return measured;
    });
    expect(gaps.map((gap) => gap.kind)).toEqual(["p", "div[data-scroll=table]", "ul", "pre[data-scroll=code]", "p"]);
    const first = gaps[0]!;
    const last = gaps.at(-1)!;
    expect(first.top).toBe("0px");
    expect(parseFloat(first.prose.top)).toBeGreaterThan(0);
    expect(last.bottom).toBe("0px");
    expect(parseFloat(last.prose.bottom)).toBeGreaterThan(0);
    for (const gap of gaps.slice(1)) expect(gap.top, `${gap.kind} top`).toBe(gap.prose.top);
    for (const gap of gaps.slice(0, -1)) expect(gap.bottom, `${gap.kind} bottom`).toBe(gap.prose.bottom);
    expect(parseFloat(gaps[2]!.top)).toBeGreaterThan(0);
  });

  test("on a phone, opened, does not make the page scroll sideways", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "the desktop pages are wider than the kit's table");
    await page.goto("/kit/");
    await parts(page).summary.tap();
    await expect(parts(page).table).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test("breaks no WCAG rule when open", async ({ page }) => {
    await page.goto("/kit/");
    await parts(page).summary.click();
    await expect(parts(page).table).toBeVisible();
    const { violations } = await new AxeBuilder({ page })
      .include("section[aria-labelledby='kit-hidden-answer']")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => ({ rule: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
  });

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });

    test("still opens on a click", async ({ page }) => {
      await page.goto("/kit/");
      const { details, summary, answer } = parts(page);
      await expect(answer).toBeHidden();
      await summary.click();
      await expect(details).toHaveAttribute("open", "");
      await expect(answer).toBeVisible();
    });
  });
});

test.describe("the gap between blocks in prose", () => {
  // Every pair of a paragraph, a list, a table and a code block, each kind before and after each
  // other: two paragraphs first, whose gap is the prose's own, then the rest. The table and code
  // block are copies of the kit's own, rendered by renderMarkdown; the list is a copy of the kit's.
  const SEQUENCE = ["p", "p", "code", "code", "table", "table", "p", "table", "list", "table", "code", "list", "code", "p"] as const;
  const PAIRS = SEQUENCE.slice(1).map((kind, i) => `${SEQUENCE[i]} > ${kind}`);

  // Puts copies of the kit's blocks in `SEQUENCE` order into `where`, before `before` (or at its end),
  // and measures the rendered gap between each pair of neighbours; the copies are then removed.
  const gapsIn = (page: Page, where: string, before: string | null, open: boolean) =>
    page.evaluate(
      ({ where, before, open, sequence }) => {
        const prose = (name: string) => document.querySelector(`section[aria-labelledby='kit-${name}'] .prose`)!;
        const source = {
          p: () => Object.assign(document.createElement("p"), { textContent: "A paragraph in prose." }),
          code: () => prose("code-block").querySelector("[data-scroll=code]")!.cloneNode(true),
          table: () => prose("code-block").querySelector("[data-scroll=table]")!.cloneNode(true),
          list: () => prose("list").querySelector("ul")!.cloneNode(true),
        };
        const box = document.querySelector(where)!;
        if (open) box.setAttribute("open", "");
        const anchor = before ? box.querySelector(before) : null;
        const added = sequence.map((kind) => box.insertBefore(source[kind as keyof typeof source](), anchor) as Element);
        const gaps = added.slice(1).map((el, i) => el.getBoundingClientRect().top - added[i]!.getBoundingClientRect().bottom);
        added.forEach((el) => el.remove());
        return gaps;
      },
      { where, before, open, sequence: [...SEQUENCE] },
    );

  test("in prose, keeps the paragraphs' gap between every pair of tables, code blocks, paragraphs and lists", async ({ page }) => {
    await page.goto("/kit/");
    const gaps = await gapsIn(page, "section[aria-labelledby='kit-code-block'] .prose", null, false);
    const paragraphs = gaps[0]!;
    expect(paragraphs).toBeGreaterThan(0);
    expect(PAIRS.filter((_, i) => Math.abs(gaps[i]! - paragraphs) > 0.5).map((pair) => `${pair}: ${gaps[PAIRS.indexOf(pair)]}px`)).toEqual([]);
  });

  test("in an open hidden answer, keeps the same gap between every pair, the kit's own table and code block among them", async ({ page }) => {
    await page.goto("/kit/");
    const outside = (await gapsIn(page, "section[aria-labelledby='kit-code-block'] .prose", null, false))[0]!;
    const inside = await gapsIn(page, "section[aria-labelledby='kit-hidden-answer'] details", ":scope > p:last-child", true);
    expect(inside[0]).toBe(outside);
    expect(PAIRS.filter((_, i) => Math.abs(inside[i]! - outside) > 0.5).map((pair) => `${pair}: ${inside[PAIRS.indexOf(pair)]}px`)).toEqual([]);
    // The answer's own children, after its summary: a paragraph, the table, the code block, a paragraph.
    const own = await page.locator("section[aria-labelledby='kit-hidden-answer'] details").first().evaluate((el) => {
      const children = [...el.children].slice(1);
      return {
        kinds: children.map((child) => child.tagName.toLowerCase() + (child.hasAttribute("data-scroll") ? `[data-scroll=${child.getAttribute("data-scroll")}]` : "")),
        gaps: children.slice(1).map((child, i) => child.getBoundingClientRect().top - children[i]!.getBoundingClientRect().bottom),
      };
    });
    expect(own.kinds).toEqual(["p", "div[data-scroll=table]", "pre[data-scroll=code]", "p"]);
    for (const [i, gap] of own.gaps.entries()) expect(Math.abs(gap - outside), `${own.kinds[i]} > ${own.kinds[i + 1]}`).toBeLessThanOrEqual(0.5);
  });

  test("in an open hidden answer in a nested article, starts a heading that opens the answer straight under the summary, as a paragraph does", async ({ page }) => {
    await page.goto("/kit/");
    // A copy of the kit's first hidden answer, open, at the end of the kit's nested article, once as
    // it is and once with a heading of each level that article draws put first in the answer.
    const tops = await page.evaluate(() => {
      const prose = document.querySelector("[data-nested] .prose")!;
      const measure = (first: string | null) => {
        const block = document.querySelector("section[aria-labelledby='kit-hidden-answer'] details")!.cloneNode(true) as Element;
        block.setAttribute("open", "");
        if (first) block.querySelector(":scope > summary")!.after(Object.assign(document.createElement(first), { textContent: "A heading" }));
        prose.append(block);
        const summary = block.querySelector(":scope > summary")!.getBoundingClientRect();
        const top = block.children[1]!.getBoundingClientRect().top - summary.bottom;
        block.remove();
        return top;
      };
      return { p: measure(null), h3: measure("h3"), h4: measure("h4") };
    });
    expect(tops.h3, "h3").toBe(tops.p);
    expect(tops.h4, "h4").toBe(tops.p);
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
  test("has the hero, then Series with Lucene in progress, and no latest guide or popular list yet", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText("Physicist turned engineer. I take hard systems apart and show how they work.");
    await expect(page.locator(".hero p")).toHaveText(
      "Senior Staff Software Engineer @ FanDuel. I used to search for the Higgs boson at CERN. Now I contribute to open source, build distributed systems and write guides you can step through.",
    );
    await expect(page.getByRole("region", { name: "Latest guide" })).toHaveCount(0);
    await expect(page.locator("main figure")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Popular on LinkedIn" })).toHaveCount(0);
    await expect(page.locator("main h2")).toHaveText(["Series"]);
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

  for (const url of ["/", "/guides/", "/guides/lucene/", "/about/"]) {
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

  test("/feed.xml is an Atom feed with no entry yet, dated the day it started", async ({ request }) => {
    const response = await request.get("/feed.xml");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toMatch(/xml/);
    const xml = await response.text();
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
    expect(xml).not.toContain("<entry>");
    expect(xml.match(/<updated>[^<]*<\/updated>/g)).toEqual(["<updated>2026-12-19T00:00:00Z</updated>"]);
    expect(fs.readFileSync(path.resolve(import.meta.dirname, "..", "out", "feed.xml"), "utf8")).toBe(xml);
  });

  test("/sitemap.xml lists the four pages, and not the kit", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml.match(/<loc>[^<]*<\/loc>/g)).toEqual(["/", "/guides/", "/about/", "/guides/lucene/"].map((url) => `<loc>${SITE}${url}</loc>`));
    expect(xml).not.toContain("/guides/hash-map/");
    expect(xml).not.toContain("/kit/");
  });

  test("/robots.txt allows everything but the kit and names the sitemap", async ({ request }) => {
    const text = await (await request.get("/robots.txt")).text();
    expect(text).toContain("Disallow: /kit/");
    expect(text).toContain("Allow: /");
    expect(text).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });
});
