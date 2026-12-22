import { describe, expect, it } from "vitest";
import { loadLibrary } from "../../../lib/content/guides";
import { ogResponse } from "../../../lib/og";
import { dynamic, GET, generateStaticParams } from "./route";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const bytes = async (response: Response) => Buffer.from(await response.arrayBuffer());
const ask = (...slug: string[]) => GET(new Request(`http://localhost/og/${slug.join("/")}`), { params: Promise.resolve({ slug }) });

describe("the share image route", () => {
  it("is exported statically", () => {
    expect(dynamic).toBe("force-static");
  });

  it("is built once for each guide of the real content: the hash map's image.png", () => {
    expect(generateStaticParams()).toEqual([{ slug: ["hash-map", "image.png"] }]);
  });

  it("answers the hash map's address with its card, a 1200 by 630 PNG, the bytes ogResponse draws", async () => {
    const response = await ask("hash-map", "image.png");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const png = await bytes(response);
    expect(png.subarray(0, 8).equals(PNG)).toBe(true);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.equals(await bytes(await ogResponse(["hash-map", "image.png"], loadLibrary())))).toBe(true);
  });

  it("answers 404 for an address that names no guide", async () => {
    const response = await ask("nope", "image.png");
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not found");
  });
});
