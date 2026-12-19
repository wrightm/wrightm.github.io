import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import Layout, { metadata } from "./layout";

type Element = ReactElement<Record<string, unknown> & { children: Element }>;

describe("the layout", () => {
  it("is a British English document with the page in its body", () => {
    const html = Layout({ children: <p>page</p> }) as Element;
    const body = html.props.children;
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en-GB");
    expect(body.type).toBe("body");
    expect(body.props.children).toEqual(<p>page</p>);
  });

  it("titles pages after Michael, under the site's address", () => {
    expect(metadata).toEqual({
      metadataBase: new URL("https://wrightm.github.io/"),
      title: { default: "Michael Wright", template: "%s · Michael Wright" },
    });
  });
});
