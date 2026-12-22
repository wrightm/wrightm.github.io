import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// CI runs what `pnpm verify` runs, with every action pinned to a commit, and deploys only from main.
const WORKFLOWS = path.join(import.meta.dirname, ".github", "workflows");
const files = fs.existsSync(WORKFLOWS) ? fs.readdirSync(WORKFLOWS).filter((f) => /\.ya?ml$/.test(f)).sort() : [];
const text = (file: string) => fs.readFileSync(path.join(WORKFLOWS, file), "utf8");

type Step = { uses?: string; run?: string };
type Job = { name?: string; needs?: string | string[]; if?: string; environment?: { name: string }; steps?: Step[] };
type Workflow = { on: Record<string, unknown>; jobs: Record<string, Job> };

const site = (): Workflow => parse(text("site.yml")) as Workflow;
const runsOf = (job: Job | undefined) => (job?.steps ?? []).flatMap((step) => (step.run ? [step.run] : [])).join("\n");
const MAIN_ONLY = "github.event_name != 'pull_request' && github.ref == 'refs/heads/main'";

describe("the workflows", () => {
  it("exist", () => {
    expect(files).toContain("site.yml");
  });

  it("pin every action to a 40-character commit hash followed by its version", () => {
    const unpinned = files.flatMap((file) =>
      text(file)
        .split("\n")
        .filter((line) => /^\s*(?:-\s+)?uses:/.test(line))
        .filter((line) => !/uses:\s+[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d\S*$/.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(unpinned).toEqual([]);
  });

  it("run on pull requests and on pushes to main", () => {
    const { on } = site();
    expect(on).toHaveProperty("pull_request");
    expect(on.push).toEqual({ branches: ["main"] });
  });

  it("run every step of pnpm verify in CI, so the two cannot drift", () => {
    const { jobs } = site();
    const build = Object.values(jobs).find((job) => job.name === "site build");
    const builds = runsOf(build);
    for (const command of ["pnpm spell", "pnpm typecheck", "pnpm test:coverage", "pnpm build", "pnpm exec playwright test"]) {
      expect(builds, command).toContain(command);
    }
    expect(runsOf(jobs.mutation)).toContain("pnpm mutation:full");
  });

  it("install every browser the Playwright projects use", () => {
    const { jobs } = site();
    const build = Object.values(jobs).find((job) => job.name === "site build");
    expect(runsOf(build)).toMatch(/pnpm exec playwright install --with-deps chromium webkit/);
  });

  it("upload the Pages artifact and deploy only from main, after both checks pass", () => {
    const { jobs } = site();
    const build = Object.values(jobs).find((job) => job.name === "site build");
    const upload = build?.steps?.find((step) => step.uses?.startsWith("actions/upload-pages-artifact@"));
    expect(upload).toMatchObject({ if: MAIN_ONLY });
    expect(jobs.deploy).toMatchObject({ if: MAIN_ONLY, environment: { name: "github-pages" } });
    expect(jobs.deploy?.needs).toEqual(["build", "mutation"]);
  });

  it("smoke-test the live site after a deploy", () => {
    const { jobs } = site();
    const live = jobs["smoke-live"];
    expect(live?.needs).toBe("deploy");
    expect(runsOf(live)).toContain("pnpm exec playwright test");
    const env = live?.steps?.find((step) => step.run?.includes("playwright test")) as { env?: Record<string, string> };
    expect(env.env).toEqual({ SMOKE_ORIGIN: "https://wrightm.github.io" });
  });
});
