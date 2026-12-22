import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { stillPath } from "../../../lib/figures/load";
import { dynamic, generateStaticParams, GET } from "./route";

const ask = (...id: string[]) =>
  GET(new Request(`http://localhost/figures/${id.join("/")}`), { params: Promise.resolve({ id }) });

describe("the stills route", () => {
  it("is exported statically", () => {
    expect(dynamic).toBe("force-static");
  });

  it("is built once for each figure, with .svg on the last part", () => {
    expect(generateStaticParams()).toEqual([
      { id: ["hash-map", "high-bits.svg"] },
      { id: ["hash-map", "put.svg"] },
      { id: ["hash-map", "resize.svg"] },
    ]);
  });

  it.each(["high-bits", "put", "resize"])("answers %s with its committed still", async (name) => {
    const response = await ask("hash-map", `${name}.svg`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(bytes.equals(fs.readFileSync(stillPath(`hash-map/${name}`)))).toBe(true);
  });

  it("answers 404 for an address that is not a figure", async () => {
    const response = await ask("hash-map", "nope.svg");
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not found");
  });
});
