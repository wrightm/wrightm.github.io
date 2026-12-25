import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { Header } from "../components/Header";
import Layout, { metadata } from "./layout";

type Element = ReactElement<Record<string, unknown> & { children: unknown }>;

describe("the layout", () => {
  it("is a British English document with the header, then the page, in its body", () => {
    const html = Layout({ children: <p>page</p> }) as Element;
    const body = html.props.children as Element;
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en-GB");
    expect(body.type).toBe("body");
    expect(body.props.children).toEqual([<Header />, <p>page</p>]);
  });

  it("titles pages after Michael, under the site's address", () => {
    expect(metadata).toEqual({
      metadataBase: new URL("https://wrightm.github.io/"),
      title: { default: "Michael Wright", template: "%s · Michael Wright" },
      description: "Guides you can step through, by Michael Wright.",
    });
  });
});
