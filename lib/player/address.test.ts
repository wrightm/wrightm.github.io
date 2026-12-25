import { describe, expect, it } from "vitest";
import { parseStepAddress, stepAddress } from "./address";

describe("stepAddress", () => {
  it("counts steps from 1, so index 2 is step 3", () => {
    expect(stepAddress("put", 2)).toBe("#put-3");
    expect(stepAddress("put", 0)).toBe("#put-1");
  });

  it("keeps a name with a hyphen whole", () => {
    expect(stepAddress("high-bits", 31)).toBe("#high-bits-32");
  });
});

describe("parseStepAddress", () => {
  it("returns the zero-based index", () => {
    expect(parseStepAddress("#put-3", "put", 13)).toBe(2);
    expect(parseStepAddress("#put-1", "put", 13)).toBe(0);
    expect(parseStepAddress("#put-13", "put", 13)).toBe(12);
    expect(parseStepAddress("#put-10", "put", 13)).toBe(9);
  });

  it("reads a name with a hyphen", () => {
    expect(parseStepAddress("#high-bits-32", "high-bits", 32)).toBe(31);
  });

  it("lets the name passed in decide where the name ends", () => {
    expect(parseStepAddress("#step-2-3", "step-2", 5)).toBe(2);
    expect(parseStepAddress("#step-2", "step", 5)).toBe(1);
    expect(parseStepAddress("#step-2", "step-2", 5)).toBeNull();
  });

  it.each([
    "",
    "#put",
    "#put-",
    "#put-0",
    "#put-14",
    "#put-x",
    "#put-3x",
    "#put--1",
    "#other-2",
    "#put-03 ",
    "#put-03",
    "#put-+3",
    "#put- 3",
    "#put-3 ",
    "#put-3\n",
    "#put-3.0",
    "#put-3.",
    "#put-1e1",
    "#put-0x3",
    "#put-٣",
    "put-3",
    "##put-3",
    "#putx-3",
    "#pu-3",
    "#xput-3",
    "#PUT-3",
    "#put-99999999999999999999999",
  ])("%j names no step", (hash) => {
    expect(parseStepAddress(hash, "put", 13)).toBeNull();
  });

  it("names no step when the figure has none", () => {
    expect(parseStepAddress("#put-1", "put", 0)).toBeNull();
  });

  it("takes a name with pattern characters literally", () => {
    expect(parseStepAddress("#a.c-2", "a.c", 5)).toBe(1);
    expect(parseStepAddress("#abc-2", "a.c", 5)).toBeNull();
    expect(parseStepAddress("#(x)-2", "(x)", 5)).toBe(1);
    expect(parseStepAddress("#a+-2", "a+", 5)).toBe(1);
    expect(parseStepAddress("#aa-2", "a+", 5)).toBeNull();
  });

  it("round-trips every index of a figure", () => {
    for (const name of ["put", "high-bits", "step-2", "a.c"]) {
      for (let count = 1; count <= 25; count++) {
        for (let i = 0; i < count; i++) {
          expect(parseStepAddress(stepAddress(name, i), name, count)).toBe(i);
        }
        expect(parseStepAddress(stepAddress(name, count), name, count)).toBeNull();
      }
    }
  });
});
