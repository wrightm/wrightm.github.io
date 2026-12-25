// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { JsonLd } from "./JsonLd";

afterEach(cleanup);

describe("JsonLd", () => {
  it("is one script of type application/ld+json holding the JSON it is given, unescaped", () => {
    const json = '{"a":"x \\u003c/script> & y"}';
    const { container } = render(<JsonLd json={json} />);
    const scripts = container.querySelectorAll("script");
    expect(scripts).toHaveLength(1);
    expect(scripts[0]!.getAttribute("type")).toBe("application/ld+json");
    expect(scripts[0]!.textContent).toBe(json);
  });
});
