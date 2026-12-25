# Site build: the record of six proofs

Task 2A of `2026-12-19-site-build.md`. The plan rests on six claims that came from reading documentation. Each was run once as a throwaway proof in a scratch worktree at `d84f582` (`pnpm install --frozen-lockfile`, no dependency added or changed), then the worktree was removed. Only this record is kept.

| # | Claim, in short | Verdict |
| --- | --- | --- |
| 1 | `evaluate` in `md` format keeps a remark-inserted JSX element and leaves `a < b and {x}` as text | True; with `rehype-raw`, only given a `passThrough` list |
| 2 | `next build` exports a `force-static` catch-all route ending `.svg`, and `scripts/serve.ts` serves it as `image/svg+xml` | True |
| 3 | `ImageResponse` renders text in a font loaded from a `@fontsource` `.woff` | True |
| 4 | Mermaid 12.3.0 puts the `:::person` class on the node's group, where page CSS can select it, with `securityLevel: "strict"` | True, with a note for Task 13 |
| 5 | The Tech Stack versions install together without Fumadocs, and `pnpm verify` runs | True |
| 6 | IBM Plex Mono at 13px measures 78 for 10 characters (within 0.5) in Chromium and WebKit | True |

Node 22.14.0, pnpm 10.30.3, Playwright 1.65.1 with its own Chromium and WebKit, on macOS.

## 1. Markdown with a component from a remark plugin

**Claim:** `@mdx-js/mdx` `evaluate` with `format: "md"` keeps an `mdxJsxFlowElement` inserted by a remark plugin and renders the component given for it, while `a < b and {x}` in the same file stays text.

**Proof** (`spike/claim1.tsx`, run with `pnpm exec tsx`):

```tsx
import React from "react";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

const source = "# Title\n\nWhen a < b and {x} holds.\n\n::figure\n\nAfter.\n";

// Swaps the paragraph `::figure` for a JSX flow element.
function remarkFigure() {
  return (tree: any) => {
    tree.children = tree.children.map((node: any) =>
      node.type === "paragraph" && node.children[0]?.value === "::figure"
        ? {
            type: "mdxJsxFlowElement",
            name: "Figure",
            attributes: [{ type: "mdxJsxAttribute", name: "trace", value: "hash-map" }],
            children: [],
          }
        : node,
    );
  };
}

const { default: Content } = await evaluate(source, { ...runtime, format: "md", remarkPlugins: [remarkFigure] });
const html = renderToStaticMarkup(
  <Content components={{ Figure: ({ trace }: { trace: string }) => <figure data-trace={trace}>FIGURE</figure> }} />,
);
```

**Output:**

```text
<h1>Title</h1>
<p>When a &lt; b and {x} holds.</p>
<figure data-trace="hash-map">FIGURE</figure>
<p>After.</p>
figure rendered: true
text kept: true
```

**Control:** the same file with `format: "mdx"` fails with `ReferenceError: x is not defined` (the compiled output reads `children: ["When a < b and ", x, " holds."]`), so the text result really comes from `md` format.

**Shape that worked, for Task 13:** options `{ ...runtime, format: "md", remarkPlugins: [plugin] }`, where `runtime` is `import * as runtime from "react/jsx-runtime"`. The plugin is a function returning a transformer `(tree) => void` that replaces an mdast node in place with `{ type: "mdxJsxFlowElement", name: "Figure", attributes: [{ type: "mdxJsxAttribute", name, value }], children: [] }`. The component is passed at render time through the `components` prop of the evaluated default export. The proof above used no rehype plugin. Task 13 also adds `rehype-raw` so that inline HTML such as `<kbd>` becomes an element, and then the plugin needs a `passThrough` list, or `evaluate` throws (fix round 1, below).

**Fix round 1: with `rehype-raw`, as Task 13 uses it.** Review pointed out that Task 13 expects an inline `<kbd>` to pass through as an element through `rehype-raw` (plan, Task 13 Step 1), which the shape above leaves out. The same proof was run again in a fresh scratch worktree at `a9ae833`, with rehype-raw 7.0.0 as installed, in three ways, on a file that holds the remark-inserted component, `a < b and {x}` and an inline `<kbd>K</kbd>` (`spike/claim1-raw.tsx`, run with `pnpm exec tsx`):

```tsx
import rehypeRaw from "rehype-raw";

const source = "# Title\n\nWhen a < b and {x} holds, press <kbd>K</kbd>.\n\n::figure\n\nAfter.\n";
const passThrough = ["mdxJsxFlowElement", "mdxJsxTextElement", "mdxFlowExpression", "mdxTextExpression", "mdxjsEsm"];
const cases = [
  ["no rehype-raw", []],
  ["rehype-raw alone", [rehypeRaw]],
  ["rehype-raw with passThrough", [[rehypeRaw, { passThrough }]]],
];
// For each case: evaluate(source, { ...runtime, format: "md", remarkPlugins: [remarkFigure], rehypePlugins }),
// then renderToStaticMarkup with the same `Figure` component as above, or print the error.
```

**Output:**

```text
--- no rehype-raw
<h1>Title</h1>
<p>When a &lt; b and {x} holds, press K.</p>
<figure data-trace="hash-map">FIGURE</figure>
<p>After.</p>
figure rendered: true
text kept: true
kbd element: false
--- rehype-raw alone
threw: Cannot compile `mdxJsxFlowElement` node. It looks like you are using MDX nodes with `hast-util-raw` (or `rehype-raw`). If you use this because you are using remark or rehype plugins that inject `'html'` nodes, then please raise an issue with that plugin, as it’s a bad and slow idea. If you use this because you are using markdown syntax, then you have to configure this utility (or plugin) to pass through these nodes (see `passThrough` in docs), but you can also migrate to use the MDX syntax
--- rehype-raw with passThrough
<h1>Title</h1>
<p>When a &lt; b and {x} holds, press <kbd>K</kbd>.</p>
<figure data-trace="hash-map">FIGURE</figure>
<p>After.</p>
figure rendered: true
text kept: true
kbd element: true
```

What was seen:

- Without `rehype-raw`, the component renders and the text stays text, but the `<kbd>` tags are silently dropped: only `K` is left.
- With `rehype-raw` alone, `evaluate` throws on the remark-inserted `mdxJsxFlowElement`.
- With `rehype-raw` and the `passThrough` list, all three hold: the component renders, `a < b and {x}` stays text and `<kbd>K</kbd>` is an element.

**Shape for Task 13, corrected:** `{ ...runtime, format: "md", remarkPlugins: [plugin], rehypePlugins: [[rehypeRaw, { passThrough: ["mdxJsxFlowElement", "mdxJsxTextElement", "mdxFlowExpression", "mdxTextExpression", "mdxjsEsm"] }]] }`. Only `mdxJsxFlowElement` occurs in this proof; the other four names were not exercised here, and are listed because they are the MDX node types the error refers to.

**Verdict:** true, with and without `rehype-raw`, as long as `rehype-raw` is given the `passThrough` list.

## 2. A static `.svg` route, served with the right type

**Claim:** `next build` with `output: "export"` writes a file for a `force-static` catch-all route whose last segment ends in `.svg`, and `scripts/serve.ts` serves it as `image/svg+xml`.

**Proof:** the repo's own `next.config.ts` (`output: "export"`, `trailingSlash: true`), plus `app/stills/[...path]/route.ts`:

```ts
export const dynamic = "force-static";

export function generateStaticParams() {
  return [{ path: ["hash-map", "insert.svg"] }];
}

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><text>${path.join("/")}</text></svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml" } });
}
```

**Commands:** `pnpm build`, then `pnpm exec tsx scripts/run/serve.ts` (the real server, serving the scratch `out/` on port 4173), then `curl -s -D - http://localhost:4173/stills/hash-map/insert.svg`.

**Output:**

```text
Route (app)
└   /stills/[...path]
  └ ● /stills/hash-map/insert.svg

out/stills/hash-map/insert.svg: SVG Scalable Vector Graphics image

HTTP/1.1 200 OK
content-type: image/svg+xml

<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><text>hash-map/insert.svg</text></svg>
```

The file is written at `out/stills/hash-map/insert.svg` itself, not as a folder with an `index.html`, despite `trailingSlash: true`. A missing name, `/stills/hash-map/missing.svg`, returns `404 text/html; charset=utf-8`.

**Verdict:** true.

## 3. An Open Graph image in a `@fontsource` font

**Claim:** `ImageResponse` from `next/og` renders text in a font loaded from a `@fontsource` `.woff` file.

**Proof** (`spike/claim3.tsx`): the same text, `iiii MMMM 0O` at 64px on a 600 by 120 image, rendered three ways: with no `fonts` option (the built-in default), with `ibm-plex-mono-latin-400-normal.woff`, and with `newsreader-latin-400-normal.woff`.

```tsx
const data = fs.readFileSync("node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff");
new ImageResponse(
  <div style={{ display: "flex", width: "100%", height: "100%", background: "white", fontSize: 64, fontFamily: "Plex Mono" }}>
    iiii MMMM 0O
  </div>,
  { width: 600, height: 120, fonts: [{ name: "Plex Mono", data, weight: 400, style: "normal" }] },
);
```

**Output** (content type, bytes, first 12 hex digits of the SHA-256):

```text
default    image/png 6419 1fb398ced027
plex-mono  image/png 5725 82205b906d53
newsreader image/png 8455 ad37c0c5da33
```

Looking at the images: the Plex Mono one has slab-serifed `i`s as wide as the `M`s and a dotted zero; the default one has narrow sans-serif `i`s and a plain zero. The three images differ, so the font file decides the drawing.

The same function as a `force-static` route handler, `app/og.png/route.tsx`, reading the font with `fs` from `process.cwd()`, built with `pnpm build` to `out/og.png` (`PNG image data, 600 x 120`), byte for byte the same as the Plex Mono image above (SHA-256 `82205b906d53078588d8afe2dc2040a1fe1e797d71232f946545bc41b20dafc3` for both).

Two things the proof ran into, which are how `ImageResponse` behaves and not caveats on the claim: `fonts: []` throws `No fonts are loaded. At least one font is required to calculate the layout.` (leave the option out to get the default), and `fontFamily: undefined` in a style throws `Cannot read properties of undefined (reading 'split')`.

**Verdict:** true. Only `.woff` was tried, as the claim names; `.woff2` was not.

## 4. A Mermaid class a page stylesheet can reach

**Claim:** Mermaid 12.3.0 puts the class given with `:::person` on the node's group in the rendered SVG, where page CSS can select it, with `securityLevel: "strict"`.

**Proof** (`spike/claim4.ts`): Playwright opens a blank page in Chromium and in WebKit, adds `node_modules/mermaid/dist/mermaid.min.js` (package version 12.3.0), and runs:

```ts
mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
const { svg } = await mermaid.render("d1", "flowchart LR\n  reader[Reader]:::person --> site[Site]");
document.getElementById("out").innerHTML = svg;
document.querySelector("#out svg g.node.person"); // must not be null
```

**Output** (the same in both browsers; markup cut at 400 characters):

```text
securityLevel: "strict"
personNode: <g class="node default person" id="d1-flowchart-reader-0" data-look="neo" transform="translate(88, 34.5)"><rect class="basic label-container" style="" x="-76" y="-22.5" width="152" height="45"></rect><g class="label" style="" transform="translate(-60, -10.5)"><rect></rect><foreignObject width="120" height="21">...
otherNodeClass: "node default"
```

The class is on the node's `<g>`, next to `node default`, and only on the `:::person` node. A page selector `g.node.person` finds it.

**Note for Task 13:** selecting is not the same as winning. Mermaid puts a `<style>` inside the SVG whose rules are scoped by the diagram's id:

```text
#d1 .node rect,#d1 .node circle,#d1 .node ellipse,#d1 .node polygon,#d1 .node path{fill:#ffffff;stroke:#28253D;stroke-width:2px;}
```

A page rule `.node.person rect { fill: rgb(1, 2, 3) }` gave a computed fill of `rgb(255, 255, 255)` in both browsers: the id selector wins on specificity. The same rule with `!important` gave `rgb(1, 2, 3)` in both. So page CSS for these nodes needs `!important` or a selector at least as specific as an id. Other ways (Mermaid's `themeCSS`, `classDef`, or stripping the embedded style) were not tried. The rendered node also carries `data-look="neo"`, Mermaid 12's default look.

**Verdict:** true as written: the class is on the group and page CSS selects it. The specificity point is a constraint on how Task 13 writes its stylesheet.

## 5. The Tech Stack installs without Fumadocs, and the gates run

**Claim:** The versions in Tech Stack install together without Fumadocs, and `pnpm verify` runs (Task 2 already shows this; record it).

**Evidence:**

- `pnpm install --frozen-lockfile` in the scratch worktree at `d84f582`: `Done in 3.4s using pnpm v10.30.3`. `pnpm ls --depth 0` lists the Tech Stack versions (for example `@mdx-js/mdx@3.1.1`, `mermaid@12.3.0`, `typescript@7.0.2`, `@fontsource/ibm-plex-mono@5.3.2`).
- `grep -c fumadocs pnpm-lock.yaml` returns `0`, at `d84f582`, in both the main checkout and the scratch worktree. `ls node_modules/.pnpm | grep -ci fumadocs` returns `0`, and `package.json` has no mention of it.
- Task 2's report, under "Fix round 1": full `pnpm verify` exited 0 at `d84f582` (typecheck clean; 13 files and 130 tests passed; coverage 100% of statements, branches, functions and lines; Playwright 15 passed; mutation score 100.00 with 104 killed, 6 timed out, 0 survived). CI run 50484242692 on `d84f582`: `site build` and `mutation` passed. Verify was not run again for this claim.

**Verdict:** true.

## 6. IBM Plex Mono at 13px is 7.8px a character

**Claim:** IBM Plex Mono at 13px advances 7.8px a character in Chromium and in WebKit (`getComputedTextLength` of a 10-character string is 78, within 0.5).

**Proof** (`spike/claim6.ts`): Playwright serves a page and the package's own `@fontsource/ibm-plex-mono/index.css` and font files from disk under a made-up origin, then measures SVG `<text>` elements at 13px once `document.fonts` reports the face loaded. The font stack ends in `serif`, so that if Plex failed to load the text would fall back to a proportional font and measure something else.

```html
<link rel="stylesheet" href="/fontsource/index.css">
<svg width="400" height="100">
  <text id="plex" style="font-family: 'IBM Plex Mono', serif; font-size: 13px">0123456789</text>
  <text id="mixed" style="font-family: 'IBM Plex Mono', serif; font-size: 13px">a &lt; b{x}Wi</text>
  <text id="control" style="font-family: monospace; font-size: 13px">0123456789</text>
  <text id="serif" style="font-family: 'Not Plex', serif; font-size: 13px">0123456789</text>
</svg>
```

```ts
await document.fonts.load("13px 'IBM Plex Mono'", "0123456789");
await document.fonts.ready;
document.fonts.check("13px 'IBM Plex Mono'");
document.getElementById("plex").getComputedTextLength();
```

**Output:**

| | Chromium | WebKit |
| --- | --- | --- |
| `document.fonts.check` | `true` | `true` |
| Plex face with status `loaded` | `IBM Plex Mono 400 normal U+0-FF, ...` | `IBM Plex Mono 400 normal U+0-ff, ...` |
| font file fetched | `files/ibm-plex-mono-latin-400-normal.woff2` | the same |
| `0123456789` in Plex | **78** | **78** |
| `a < b{x}Wi` in Plex | 78 | 78 |
| `0123456789` in generic `monospace` | 78.015625 | 78.0126953125 |
| `0123456789` in fallback `serif` | 65 | 65 |

Both browsers give exactly 78, for digits and for a mix of narrow, wide and symbol characters. The `serif` row shows what a failed load would have measured. The generic `monospace` row shows why the stack ends in `serif`: the system monospace font is also close to 7.8px a character, so a fallback to it would not have shown up in the number.

**Verdict:** true. The browsers loaded the `.woff2` file, which the package's CSS lists first; this claim does not depend on the format.

## What this means for the tasks that depend on these claims

No claim is false, so none of Tasks 7, 10, 11, 13, 14, 15 and 17 is blocked. Two things Task 13 needs:

- Give `rehype-raw` the `passThrough` list from claim 1. Without it, `evaluate` throws on the figure's `mdxJsxFlowElement`; leaving `rehype-raw` out instead drops inline HTML tags such as `<kbd>`.
- Style Mermaid nodes with selectors that beat Mermaid's id-scoped embedded style (claim 4).
