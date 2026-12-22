import { describe, expect, it } from "vitest";
import { unaccounted } from "./page-weight";

describe("unaccounted", () => {
  const doc = "http://localhost:4183/";
  const js = "http://localhost:4183/_next/static/chunks/a.js";
  const css = "http://localhost:4183/_next/static/css/b.css";

  it("is empty when every address the page asked for has a finished response", () => {
    expect(unaccounted([doc, js, css], [css, doc, js])).toEqual([]);
  });

  it("names an address the page asked for that has no finished response, so a short count fails", () => {
    expect(unaccounted([doc, js, css], [doc, css])).toEqual([js]);
  });

  it("names each missing address once, in order, however often the page asked for it", () => {
    expect(unaccounted([css, js, css, js], [])).toEqual([css, js]);
  });

  it("does not mind finished responses the page did not list", () => {
    expect(unaccounted([doc], [doc, js])).toEqual([]);
  });

  it("is empty when the page asked for nothing", () => {
    expect(unaccounted([], [doc])).toEqual([]);
  });
});
