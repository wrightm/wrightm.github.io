// Checks the links in the built pages that go to other sites, which no test of this repo can:
//   pnpm build && pnpm links:outside
// It makes real requests, one link at a time. A weekly workflow runs it (.github/workflows/links.yml).
import path from "node:path";
import { outsideLinks } from "../lib/outside-links";

export type OutsideLinkDeps = {
  /** The static export to read the links from. */
  outDir: string;
  fetch: typeof fetch;
  /** Pauses between tries. */
  wait: (ms: number) => Promise<void>;
  log: (line: string) => void;
  error: (line: string) => void;
};

/** What every request says about itself: nothing but this. */
export const USER_AGENT = "Mozilla/5.0 (compatible; LinkCheck/1.0)";

/** The built site, the real fetch, a real pause and the console. */
export const DEFAULTS: OutsideLinkDeps = {
  outDir: path.resolve(import.meta.dirname, "..", "out"),
  fetch,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log: console.log,
  error: console.error,
};

const TRIES = 3;
const TIMEOUT_MS = 20_000;

/** LinkedIn answers automated requests with an error whatever the address, so its links cannot be checked. */
const isLinkedIn = (url: string) => {
  const host = new URL(url).hostname;
  return host === "linkedin.com" || host.endsWith(".linkedin.com");
};

/** A problem that may pass on another try: the server is busy, down or the network dropped. */
const mayPass = (status: number) => status === 429 || status >= 500;

function describe(failure: unknown): string {
  if (!(failure instanceof Error)) return String(failure);
  return failure.cause instanceof Error ? `${failure.message} (${failure.cause.message})` : failure.message;
}

async function request(url: string, method: "HEAD" | "GET", deps: OutsideLinkDeps): Promise<number> {
  const response = await deps.fetch(url, { method, headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  return response.status;
}

type Outcome = { ok: boolean; retry: boolean; text: string };

/** One try: HEAD, and GET when the server refuses HEAD. */
async function attempt(url: string, deps: OutsideLinkDeps): Promise<Outcome> {
  try {
    let status = await request(url, "HEAD", deps);
    if (status === 405) status = await request(url, "GET", deps);
    return { ok: status < 400, retry: mayPass(status), text: String(status) };
  } catch (failure) {
    return { ok: false, retry: true, text: describe(failure) };
  }
}

/** `null` when the link answers 2xx or 3xx, else what went wrong. */
async function problem(url: string, deps: OutsideLinkDeps): Promise<string | null> {
  let outcome = await attempt(url, deps);
  for (let tried = 1; ; tried++) {
    if (outcome.ok) return null;
    if (!outcome.retry || tried === TRIES) return outcome.text;
    await deps.wait(1000 * tried);
    outcome = await attempt(url, deps);
  }
}

/** `pnpm links:outside`. Returns the exit code: 1 when any link failed, or the pages could not be read. */
export async function main(deps: OutsideLinkDeps): Promise<number> {
  try {
    const links = outsideLinks(deps.outDir);
    let ok = 0;
    let failed = 0;
    let skipped = 0;
    for (const { url, pages } of links) {
      if (isLinkedIn(url)) {
        skipped++;
        deps.log(`not checked ${url} (LinkedIn refuses automated requests)`);
        continue;
      }
      const wrong = await problem(url, deps);
      if (wrong === null) {
        ok++;
        deps.log(`ok ${url}`);
        continue;
      }
      failed++;
      deps.error(`FAIL ${url}: ${wrong}`);
      for (const page of pages) deps.error(`  on ${page}`);
    }
    deps.log(`checked ${links.length} links: ${ok} ok, ${failed} failed, ${skipped} not checked`);
    return failed > 0 ? 1 : 0;
  } catch (failure) {
    deps.error((failure as Error).message);
    return 1;
  }
}
