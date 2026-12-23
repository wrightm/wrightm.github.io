import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { unaccounted } from "../lib/page-weight";
import { committedFigureIds } from "../test/figures";

// One smoke test per page the build exported: every `index.html` under out/ is a page, so a new
// page is covered the moment it is built.
const OUT = path.resolve(import.meta.dirname, "..", "out");

/**
 * Every page the site should have. The pages found in out/ must be exactly these, so a page that
 * goes missing fails as loudly as one nobody meant to build.
 */
const EXPECTED = [
  "/",
  "/about/",
  "/guides/",
  "/guides/lucene/",
  "/kit/",
  // Next exports the not-found page twice. Nothing links to either copy, but both are built
  // pages, so both get every check below.
  "/404/",
  "/_not-found/",
];

/** The accessibility rules each page must pass: WCAG 2.0 and 2.1, levels A and AA. */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/**
 * The most each page may transfer as it loads, in KB of 1024 bytes: the sum of every response's
 * encoded body, before any press. A page not named here has the default.
 *
 * These numbers are Michael's: he accepted them on 2026-12-23, and a change to one is his to make.
 * Each is a measurement of the build on 2026-12-22 plus 15%, rounded up to a whole KB: the default
 * from the largest ordinary page, /guides/lucene/ at 760.2 KB, and the kit's from its own
 * 3,426.9 KB, most of it Mermaid and the ELK layout it loads to draw the six diagrams.
 */
const BUDGET_KB: Record<string, number> = { default: 875, "/kit/": 3941 };

/** The pages that ask search engines not to index them: the kit, and Next's two copies of the not-found page. */
const NOINDEX = ["/kit/", "/404/", "/_not-found/"];

function pagesIn(dir: string): string[] {
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...pagesIn(full));
    else if (entry.name === "index.html") found.push(full);
  }
  return found;
}

/** `out/a/b/index.html` is served at `/a/b/`. */
function urlOf(file: string): string {
  const folder = path.relative(OUT, path.dirname(file)).split(path.sep).join("/");
  return folder === "" ? "/" : `/${folder}/`;
}

const PAGES = fs.existsSync(OUT) ? pagesIn(OUT).map(urlOf).sort() : [];

/** The file in out/ a same-origin path names, as the server resolves it, or null. */
function fileFor(pathname: string): string | null {
  const file = path.join(OUT, decodeURIComponent(pathname));
  if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  const index = path.join(file, "index.html");
  return fs.existsSync(index) ? index : null;
}

/**
 * Every `id` in a built HTML file, as the browser would decode it, against the number of steps
 * when the element is a figure with `data-steps`, and null otherwise.
 */
const targetsByFile = new Map<string, Map<string, number | null>>();
function targetsIn(file: string): Map<string, number | null> {
  let targets = targetsByFile.get(file);
  if (!targets) {
    targets = new Map();
    const html = fs.readFileSync(file, "utf8");
    for (const [, tag, attributes] of html.matchAll(/<([a-zA-Z][\w-]*)(\s[^>]*)?>/g)) {
      const id = attributes?.match(/\sid="([^"]*)"/);
      if (!id) continue;
      const steps = tag!.toLowerCase() === "figure" ? attributes!.match(/\sdata-steps="(\d+)"/) : null;
      targets.set(decodeEntities(id[1]!), steps ? Number(steps[1]) : null);
    }
    targetsByFile.set(file, targets);
  }
  return targets;
}

/**
 * Whether a fragment names something in the file: an element with that id, or `<id>-<n>`, step n
 * of a figure with that id and at least n steps.
 */
function resolves(file: string, fragment: string): boolean {
  const targets = targetsIn(file);
  if (targets.has(fragment)) return true;
  const step = fragment.match(/^(.+)-([1-9]\d*)$/);
  const steps = step ? targets.get(step[1]!) : null;
  return typeof steps === "number" && Number(step![2]) <= steps;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * Every figure still a built page carries for readers without JavaScript: its `src`,
 * `/figures/<id>.svg`, and the name of its figure on the page. The name is read from the first
 * caption's address, `<name>-1`, since a page may prefix it to keep two figures of one name apart.
 */
function stillsIn(file: string): { src: string; name: string }[] {
  const html = fs.readFileSync(file, "utf8");
  return Array.from(html.matchAll(/<noscript>(.*?)<\/noscript>/gs), (m) => m[1]!).flatMap((noscript) => {
    const src = noscript.match(/<img[^>]*\ssrc="([^"]*\/figures\/[^"]*\.svg)"/);
    if (!src) return [];
    const first = noscript.match(/<li[^>]*\sid="([^"]*)-1"/);
    return [{ src: decodeEntities(src[1]!), name: first ? decodeEntities(first[1]!) : "" }];
  });
}

const ROOT = path.resolve(import.meta.dirname, "..");

/** Every committed still under a guides folder, by the figure id it is served as: `<guide>/<name>`. */
function committedStills(guides: string): { id: string; file: string }[] {
  // A clone with no guide has no content/guides folder, as git keeps no empty folder.
  if (!fs.existsSync(guides)) return [];
  const found: { id: string; file: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".svg") && path.basename(dir) === "animations") {
        const guide = path.relative(guides, path.dirname(dir)).split(path.sep).join("/");
        found.push({ id: `${guide}/${entry.name.slice(0, -".svg".length)}`, file: full });
      }
    }
  };
  walk(guides);
  return found;
}

/** Waits for every image to finish loading, including any the browser would have loaded lazily. */
async function settleImages(page: Page) {
  await page.evaluate(async () => {
    const images = Array.from(document.images);
    for (const img of images) img.loading = "eager";
    await Promise.all(images.map((img) => img.decode().catch(() => undefined)));
  });
}

/** Every violation of the WCAG rules on the page as it stands, by rule and the elements it names. */
async function accessibilityViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return violations.map((v) => ({ rule: v.id, help: v.help, targets: v.nodes.map((node) => node.target.join(" ")) }));
}

test("the build exported exactly the pages the site should have", () => {
  expect(PAGES).toEqual([...EXPECTED].sort());
});

// The figure checks in the sweep below pass on a page with no figure, so make sure one has some.
// The site has no guide yet, so the kit, with its fixture figures, is the one page that does.
test("at least one built page carries a figure", () => {
  const withFigures = PAGES.filter((url) =>
    Array.from(targetsIn(fileFor(url)!).values()).some((steps) => typeof steps === "number"),
  );
  expect(withFigures).toEqual(["/kit/"]);
});

// A link to a step of a figure is checked by `resolves`, so check `resolves` against a real one:
// the kit's three-step figure, named "frame".
test("a step address resolves only to a step the figure has", () => {
  const kit = fileFor("/kit/")!;
  expect(targetsIn(kit).get("frame")).toBe(3);
  for (const fragment of ["frame", "frame-1", "frame-2", "frame-3"]) expect(resolves(kit, fragment), fragment).toBe(true);
  for (const fragment of ["frame-4", "frame-99", "frame-0", "frame-x", "frame-02", "other-2", "kit-figure-frame-1"]) {
    expect(resolves(kit, fragment), fragment).toBe(false);
  }
});

// This checks what a reader actually meets: a missing address answers 404 with the not-found page.
test("an address with no page answers 404 with the not-found page", async ({ page }) => {
  const response = await page.goto("/no-such-page/");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle("Page not found · Michael Wright");
  await expect(page.locator("h1:visible")).toHaveText("Page not found");
  await expect(page.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
  expect(await accessibilityViolations(page)).toEqual([]);
});

// A fresh clone with no guide has no content/guides folder at all, as git keeps no empty folder.
test("committedStills finds no still in a guides folder that is not there", () => {
  expect(committedStills(path.join(ROOT, "content", "no-such-guides"))).toEqual([]);
});

test("committedStills finds no still in a guides folder that is there but empty", () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "no-guides-"));
  try {
    expect(committedStills(empty)).toEqual([]);
  } finally {
    fs.rmSync(empty, { recursive: true, force: true });
  }
});

// The route writes each committed still to out/ as it is, the real guides' and the fixtures'
// alike (the kit page shows a fixture figure). This checks what was built and what a reader's
// browser is told, not only that the route's code is right.
test("each exported still is the committed still, served as image/svg+xml", async ({ request }) => {
  const committed = [
    ...committedStills(path.join(ROOT, "content", "guides")),
    ...committedStills(path.join(ROOT, "fixtures", "content", "guides")),
  ].sort((a, b) => a.id.localeCompare(b.id));
  expect(committed.map((still) => still.id)).toEqual(committedFigureIds());
  for (const { id, file } of committed) {
    const bytes = fs.readFileSync(file);
    expect(fs.readFileSync(path.join(OUT, "figures", `${id}.svg`)).equals(bytes), `out/figures/${id}.svg`).toBe(true);
    const response = await request.get(`/figures/${id}.svg`);
    expect(response.status(), id).toBe(200);
    expect(response.headers()["content-type"], id).toBe("image/svg+xml");
    expect((await response.body()).equals(bytes), `${id} as served`).toBe(true);
  }
});

// app/icon.svg is the favicon, by Next's file convention. The build copies it to out/ as it is,
// and every page's head names it, so a browser asks for it rather than for /favicon.ico.
test("the favicon is app/icon.svg, served as image/svg+xml", async ({ request }) => {
  const bytes = fs.readFileSync(path.join(ROOT, "app", "icon.svg"));
  expect(fs.readFileSync(path.join(OUT, "icon.svg")).equals(bytes), "out/icon.svg").toBe(true);
  const response = await request.get("/icon.svg");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/svg+xml");
  expect((await response.body()).equals(bytes), "icon.svg as served").toBe(true);
});

// The sweep below matches each player to its still by the name in the still's captions, so check
// that reading against the kit, which shows two figures both called put in their own guides.
test("each still on the kit is matched to its figure by the name its captions carry", () => {
  expect(stillsIn(fileFor("/kit/")!)).toEqual([
    { src: "/figures/hash-table/put.svg", name: "put" },
    { src: "/figures/hash-table/high-bits.svg", name: "high-bits" },
    { src: "/figures/example/first-part/put.svg", name: "part-put" },
    { src: "/figures/example/first-part/put.svg", name: "home-put" },
  ]);
});

test.describe("every page", () => {
  test.describe.configure({ mode: "parallel" });

  for (const url of PAGES) {
    test(url, async ({ page, baseURL }) => {
      const origin = new URL(baseURL!).origin;
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(`console: ${message.text()}`);
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      page.on("requestfailed", (request) => {
        if (new URL(request.url()).origin === origin) {
          problems.push(`request failed: ${request.url()} (${request.failure()?.errorText})`);
        }
      });
      page.on("response", (response) => {
        if (new URL(response.url()).origin === origin && response.status() >= 400) {
          problems.push(`HTTP ${response.status()}: ${response.url()}`);
        }
      });

      const response = await page.goto(url);
      expect(response?.status()).toBe(200);
      await page.waitForLoadState("networkidle");

      expect((await page.title()).trim()).not.toBe("");
      await expect(page.locator("h1:visible")).toHaveCount(1);

      // Only the kit and the not-found pages ask not to be indexed, and only the kit links to the kit.
      const robots = await page.locator('meta[name="robots"]').evaluateAll((metas) => metas.map((m) => m.getAttribute("content")));
      expect(robots).toEqual(NOINDEX.includes(url) ? ["noindex"] : []);
      if (url !== "/kit/") {
        const toKit = await page.$$eval("a[href]", (links) =>
          links.map((a) => (a as HTMLAnchorElement).href).filter((href) => new URL(href).pathname.startsWith("/kit")),
        );
        expect(toKit).toEqual([]);
      }

      // The head names one icon, the favicon, and nothing else as an icon.
      const icons = await page.locator('link[rel~="icon"], link[rel~="apple-touch-icon"]').evaluateAll((links) =>
        links.map((link) => ({ rel: link.getAttribute("rel"), path: new URL((link as HTMLLinkElement).href).pathname, type: link.getAttribute("type") })),
      );
      expect(icons).toEqual([{ rel: "icon", path: "/icon.svg", type: "image/svg+xml" }]);

      // Every same-origin link names a built file, and its fragment names something in that file.
      const hrefs = await page.$$eval("a[href]", (links) => links.map((a) => (a as HTMLAnchorElement).href));
      const broken: string[] = [];
      for (const href of new Set(hrefs)) {
        const target = new URL(href);
        if (target.origin !== origin) continue;
        const file = fileFor(target.pathname);
        if (file === null) {
          broken.push(`${href}: no file in out/`);
          continue;
        }
        const id = decodeURIComponent(target.hash.slice(1));
        if (id !== "" && !resolves(file, id)) broken.push(`${href}: no element with id "${id}"`);
      }
      expect(broken).toEqual([]);

      // Every image has loaded and says what it shows.
      await settleImages(page);
      const images = await page.$$eval("img", (imgs) =>
        imgs.map((img) => ({ src: img.currentSrc || img.src, alt: img.getAttribute("alt"), width: img.naturalWidth })),
      );
      for (const image of images) {
        expect(image.width, `${image.src} did not load`).toBeGreaterThan(0);
        expect(image.alt?.trim(), `${image.src} has no alt text`).toBeTruthy();
      }

      // Each figure's still is built, and the page has one player for each still and no other:
      // the players' names are the stills' names.
      const stills = stillsIn(fileFor(url)!);
      expect(stills.filter(({ src }) => fileFor(new URL(src, origin).pathname) === null)).toEqual([]);
      expect(await page.locator("[data-figure-player]").count(), "one player for each still").toBe(stills.length);
      const players = await page.locator("[data-figure-player] figure[data-figure]").evaluateAll((els) => els.map((el) => el.id));
      expect([...players].sort()).toEqual(stills.map(({ name }) => name).sort());
      const figures = await page.locator("figure[data-figure]").all();

      // Each figure opens at step 1 of the steps it declares, and Next moves it on a step.
      for (const figure of figures) {
        const total = Number(await figure.getAttribute("data-steps"));
        const label = figure.locator("[aria-live] b");
        await expect(label).toHaveText(`Step 1 of ${total}`);
        await expect(figure.locator(".dots > *")).toHaveCount(total);
        if (total < 2) continue;
        // The caption is the figure's aria-live paragraph, so its new text is what a screen reader says.
        const live = figure.locator("p[aria-live]");
        const before = await live.textContent();
        await figure.getByRole("button", { name: "Next" }).click();
        await expect(label).toHaveText(`Step 2 of ${total}`);
        await expect(live).not.toHaveText(before!);
        await expect(live).toHaveText(new RegExp(`^Step 2 of ${total}`));
      }

      expect(await accessibilityViolations(page)).toEqual([]);

      await page.waitForLoadState("networkidle");
      expect(problems).toEqual([]);
    });
  }
});

// Review Focus 1: the narrowest phone the site supports. Nothing may push the page sideways, a
// figure's drawing and controls stay inside its frame, and code wider than the column scrolls
// inside its own box.
test.describe("every page at 360 × 740", () => {
  test.describe.configure({ mode: "parallel" });
  test.use({ viewport: { width: 360, height: 740 } });

  // The pre check below passes on a page whose code all fits, so make sure the kit has some that does not.
  test("the kit has a pre wider than its column, to check the scrolling against", async ({ page }) => {
    await page.goto("/kit/");
    const wider = await page.locator("pre").evaluateAll((pres) => pres.filter((pre) => pre.scrollWidth > pre.clientWidth).length);
    expect(wider).toBeGreaterThan(0);
  });

  for (const url of PAGES) {
    test(url, async ({ page }) => {
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      const found = await page.evaluate(() => {
        const width = window.innerWidth;
        const scrollers = ".stage, pre";
        const figures = Array.from(document.querySelectorAll<HTMLElement>("[data-figure]"));
        return {
          scrollWidth: document.documentElement.scrollWidth,
          width,
          // A drawing wider than its figure, or any part of the figure outside it but what scrolls inside the stage or a pre.
          outsideFigures: figures.flatMap((figure) => {
            const box = figure.getBoundingClientRect();
            return Array.from(figure.querySelectorAll("*"))
              .filter((el) => el.tagName.toLowerCase() === "svg" || !el.parentElement!.closest(scrollers))
              .filter((el) => {
                const r = el.getBoundingClientRect();
                return r.width > 0 && (r.left < box.left - 0.5 || r.right > box.right + 0.5);
              })
              .map((el) => `${figure.id}: ${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""}`);
          }),
          drawings: figures.flatMap((figure) =>
            Array.from(figure.querySelectorAll("svg"), (svg) => ({
              figure: figure.id,
              fits: svg.getBoundingClientRect().width <= figure.getBoundingClientRect().width + 0.5,
            })),
          ),
          // Each pre wider than its box scrolls inside it, and the box itself stays on the page.
          pres: Array.from(document.querySelectorAll("pre"))
            .filter((pre) => pre.scrollWidth > pre.clientWidth || pre.getBoundingClientRect().right > width)
            .map((pre) => ({
              scrolls: ["auto", "scroll"].includes(getComputedStyle(pre).overflowX),
              onPage: pre.getBoundingClientRect().right <= width,
            })),
        };
      });
      expect(found.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(found.width);
      expect(found.drawings.filter((d) => !d.fits)).toEqual([]);
      expect(found.outsideFigures).toEqual([]);
      for (const pre of found.pres) expect(pre).toEqual({ scrolls: true, onPage: true });
    });
  }
});

// What each page costs a reader to load, before they press anything. `pnpm serve` sends every file
// as it is, uncompressed, so the bytes are the built files' own sizes. GitHub Pages compresses, so
// a reader receives less than this. The bytes are the same in every browser, so the weight is
// measured in Chrome alone: the other projects leave out tests tagged @chromium-only.
test.describe("every page's weight", () => {
  test.describe.configure({ mode: "parallel" });

  for (const url of PAGES) {
    test(url, { tag: "@chromium-only" }, async ({ page }) => {
      const finished: string[] = [];
      const sizes: Promise<{ url: string; bytes: number }>[] = [];
      page.on("requestfinished", (request) => {
        finished.push(request.url());
        sizes.push(request.sizes().then((s) => ({ url: request.url(), bytes: s.responseBodySize })));
      });
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      // Network idle can come before the page has finished loading (it was once seen after 14 of a
      // page's 23 responses, in Safari, before this test ran in Chromium only), and a short count
      // passes a page it should fail. So every address the
      // page asked for must have a finished response before the bytes are summed: the document,
      // each script, style sheet, preload and prefetch it names, and every resource the browser
      // fetched for it, Next's prefetches included. A `nomodule` script (Next's polyfills) is for
      // browsers that cannot run modules, and every browser here can, so none fetches it.
      const asked = await page.evaluate(() => [
        location.href,
        ...Array.from(document.querySelectorAll<HTMLScriptElement>("script[src]:not([nomodule])"), (s) => s.src),
        ...Array.from(
          document.querySelectorAll<HTMLLinkElement>("link[href]:is([rel~=stylesheet], [rel~=preload], [rel~=modulepreload], [rel~=prefetch])"),
          (link) => link.href,
        ),
        ...performance.getEntriesByType("resource").map((entry) => entry.name),
      ]);
      expect(unaccounted(asked, finished), `${url}: asked for, but no finished response counted`).toEqual([]);
      const responses = await Promise.all(sizes);
      expect(responses.length).toBeGreaterThan(0);
      const kb = responses.reduce((sum, r) => sum + r.bytes, 0) / 1024;
      const largest = [...responses].sort((a, b) => b.bytes - a.bytes).slice(0, 3);
      const named = largest.map((r) => `${new URL(r.url).pathname} ${(r.bytes / 1024).toFixed(1)} KB`).join(", ");
      expect(kb, `${url} transferred ${kb.toFixed(1)} KB; largest: ${named}`).toBeLessThanOrEqual(BUDGET_KB[url] ?? BUDGET_KB.default!);
    });
  }
});
