import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { tempDir, writeFiles } from "../test/temp";
import { DEFAULTS, main, USER_AGENT, type OutsideLinkDeps } from "./check-outside-links";

type Reply = number | Error;

/** A built site whose pages carry the given links, and a fetch that answers by method and address. */
function setUp(pages: Record<string, string[]>, replies: Record<string, Reply[]>) {
  const dir = tempDir("check-links");
  writeFiles(
    dir,
    Object.fromEntries(Object.entries(pages).map(([file, hrefs]) => [file, hrefs.map((href) => `<a href="${href}">x</a>`).join("")])),
  );
  const calls: { url: string; init: RequestInit }[] = [];
  const queues = new Map(Object.entries(replies).map(([key, list]) => [key, [...list]]));
  const fetchFake = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init: init! });
    const queue = queues.get(`${init!.method} ${url}`);
    const reply = queue && queue.length > 1 ? queue.shift()! : queue?.[0];
    if (reply === undefined) throw new Error(`no reply set for ${init!.method} ${url}`);
    if (reply instanceof Error) throw reply;
    return new Response(null, { status: reply });
  });
  const out: string[] = [];
  const err: string[] = [];
  const waits: number[] = [];
  const deps: OutsideLinkDeps = {
    outDir: dir,
    fetch: fetchFake as unknown as typeof fetch,
    wait: async (ms) => void waits.push(ms),
    log: (line) => out.push(line),
    error: (line) => err.push(line),
  };
  return { deps, calls, out, err, waits };
}

const A = "https://example.org/a";
const B = "https://example.org/b";

describe("pnpm links:outside", () => {
  it("passes when every link answers 200, checking each once with HEAD", async () => {
    const { deps, calls, out, err } = setUp({ "index.html": [A, B], "about/index.html": [A] }, { [`HEAD ${A}`]: [200], [`HEAD ${B}`]: [200] });
    expect(await main(deps)).toBe(0);
    expect(calls.map((c) => `${c.init.method} ${c.url}`)).toEqual([`HEAD ${A}`, `HEAD ${B}`]);
    expect(out).toEqual([`ok ${A}`, `ok ${B}`, "checked 2 links: 2 ok, 0 failed, 0 not checked"]);
    expect(err).toEqual([]);
  });

  it("fails on a 404, naming the link, the answer and the pages that carry it", async () => {
    const { deps, out, err, calls } = setUp({ "index.html": [A], "about/index.html": [A] }, { [`HEAD ${A}`]: [404] });
    expect(await main(deps)).toBe(1);
    expect(calls).toHaveLength(1);
    expect(err).toEqual([`FAIL ${A}: 404`, "  on about/index.html", "  on index.html"]);
    expect(out).toEqual(["checked 1 links: 0 ok, 1 failed, 0 not checked"]);
  });

  it("fails on a network error, naming the error and its cause", async () => {
    const failure = new Error("fetch failed", { cause: new Error("getaddrinfo ENOTFOUND example.org") });
    const { deps, err } = setUp({ "index.html": [A] }, { [`HEAD ${A}`]: [failure] });
    expect(await main(deps)).toBe(1);
    expect(err).toEqual([`FAIL ${A}: fetch failed (getaddrinfo ENOTFOUND example.org)`, "  on index.html"]);
  });

  it("names an error with no cause, and a thrown value that is not an error", async () => {
    const { deps, err } = setUp({ "index.html": [A, B] }, {});
    deps.fetch = vi.fn(async (input: string | URL | Request) => {
      if (String(input) === A) throw new Error("timed out");
      throw "odd";
    }) as unknown as typeof fetch;
    expect(await main(deps)).toBe(1);
    expect(err.filter((line) => line.startsWith("FAIL"))).toEqual([`FAIL ${A}: timed out`, `FAIL ${B}: odd`]);
  });

  it.each([429, 500, 503])("tries a %i three times, waiting longer each time, before failing", async (status) => {
    const { deps, calls, err, waits } = setUp({ "index.html": [A] }, { [`HEAD ${A}`]: [status] });
    expect(await main(deps)).toBe(1);
    expect(calls).toHaveLength(3);
    expect(waits).toEqual([1000, 2000]);
    expect(err[0]).toBe(`FAIL ${A}: ${status}`);
  });

  it("passes a link that answers 503 and then 200, and retries a network error the same way", async () => {
    const { deps, calls, out, waits } = setUp(
      { "index.html": [A, B] },
      { [`HEAD ${A}`]: [503, 200], [`HEAD ${B}`]: [new Error("reset"), new Error("reset"), 200] },
    );
    expect(await main(deps)).toBe(0);
    expect(calls).toHaveLength(5);
    expect(waits).toEqual([1000, 1000, 2000]);
    expect(out[0]).toBe(`ok ${A}`);
  });

  it("does not retry an answer that will not change, such as 400 or 410", async () => {
    const { deps, calls, waits, err } = setUp({ "index.html": [A, B] }, { [`HEAD ${A}`]: [400], [`HEAD ${B}`]: [410] });
    expect(await main(deps)).toBe(1);
    expect(err.filter((line) => line.startsWith("FAIL"))).toEqual([`FAIL ${A}: 400`, `FAIL ${B}: 410`]);
    expect(calls).toHaveLength(2);
    expect(waits).toEqual([]);
  });

  it("falls back to GET when a server refuses HEAD with 405", async () => {
    const { deps, calls, out } = setUp({ "index.html": [A] }, { [`HEAD ${A}`]: [405], [`GET ${A}`]: [200] });
    expect(await main(deps)).toBe(0);
    expect(calls.map((c) => c.init.method)).toEqual(["HEAD", "GET"]);
    expect(out[0]).toBe(`ok ${A}`);
  });

  it("fails when the GET after a refused HEAD also fails, and judges the GET's answer", async () => {
    const { deps, err, calls } = setUp({ "index.html": [A] }, { [`HEAD ${A}`]: [405], [`GET ${A}`]: [404] });
    expect(await main(deps)).toBe(1);
    expect(calls).toHaveLength(2);
    expect(err[0]).toBe(`FAIL ${A}: 404`);
  });

  it("lists LinkedIn addresses as not checked, without a request, and does not fail for them", async () => {
    const pages = ["https://www.linkedin.com/in/drmwright", "https://linkedin.com/in/x", A];
    const { deps, calls, out, err } = setUp({ "index.html": pages }, { [`HEAD ${A}`]: [200] });
    expect(await main(deps)).toBe(0);
    expect(calls).toHaveLength(1);
    expect(out).toEqual([
      `ok ${A}`,
      "not checked https://linkedin.com/in/x (LinkedIn refuses automated requests)",
      "not checked https://www.linkedin.com/in/drmwright (LinkedIn refuses automated requests)",
      "checked 3 links: 1 ok, 0 failed, 2 not checked",
    ]);
    expect(err).toEqual([]);
  });

  it("does not take a host that merely ends in linkedin.com for LinkedIn", async () => {
    const url = "https://notlinkedin.com/x";
    const { deps, calls } = setUp({ "index.html": [url] }, { [`HEAD ${url}`]: [200] });
    expect(await main(deps)).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it("exits 1 when any link fails, though others pass", async () => {
    const { deps } = setUp({ "index.html": [A, B] }, { [`HEAD ${A}`]: [200], [`HEAD ${B}`]: [404] });
    expect(await main(deps)).toBe(1);
  });

  it("sends nothing but a generic user agent, and gives up on a request that hangs", async () => {
    const { deps, calls } = setUp({ "index.html": [A] }, { [`HEAD ${A}`]: [405], [`GET ${A}`]: [200] });
    await main(deps);
    expect(USER_AGENT).toBe("Mozilla/5.0 (compatible; LinkCheck/1.0)");
    for (const { init } of calls) {
      expect(init.headers).toEqual({ "user-agent": USER_AGENT });
      expect(Object.keys(init).sort()).toEqual(["headers", "method", "signal"]);
      expect(init.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it("reports a build that is missing, instead of passing", async () => {
    const { deps, err, calls } = setUp({}, {});
    deps.outDir = `${deps.outDir}/missing`;
    expect(await main(deps)).toBe(1);
    expect(err).toHaveLength(1);
    expect(err[0]).toMatch(/ENOENT/);
    expect(calls).toEqual([]);
  });

  it("uses the built site, the real fetch and the console", () => {
    expect(DEFAULTS.outDir).toBe(path.join(process.cwd(), "out"));
    expect(DEFAULTS.fetch).toBe(fetch);
    expect(DEFAULTS.log).toBe(console.log);
    expect(DEFAULTS.error).toBe(console.error);
  });

  it("waits by really pausing for the time it is given", async () => {
    vi.useFakeTimers();
    try {
      let done = false;
      const waiting = DEFAULTS.wait(500).then(() => (done = true));
      await vi.advanceTimersByTimeAsync(499);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await waiting;
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
