import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// CI runs what `pnpm verify` runs, with every action pinned to a commit, and deploys only from main.
const WORKFLOWS = path.join(import.meta.dirname, ".github", "workflows");
const workflowFiles = () => (fs.existsSync(WORKFLOWS) ? fs.readdirSync(WORKFLOWS).filter((f) => /\.ya?ml$/.test(f)).sort() : []);
const text = (file: string) => fs.readFileSync(path.join(WORKFLOWS, file), "utf8");

type Step = { uses?: string; run?: string };
type Job = {
  name?: string;
  needs?: string | string[];
  if?: string;
  environment?: { name: string };
  permissions?: Record<string, string>;
  "timeout-minutes"?: unknown;
  steps?: Step[];
};
type Workflow = { on: Record<string, unknown>; permissions?: Record<string, string>; jobs: Record<string, Job> };

const site = (): Workflow => parse(text("site.yml")) as Workflow;
const runsOf = (job: Job | undefined) => (job?.steps ?? []).flatMap((step) => (step.run ? [step.run] : [])).join("\n");
const MAIN_ONLY = "github.event_name != 'pull_request' && github.ref == 'refs/heads/main'";

describe("the workflows", () => {
  it("exist", () => {
    expect(workflowFiles()).toContain("site.yml");
  });

  it("pin every action to a 40-character commit hash followed by its version", () => {
    const unpinned = workflowFiles().flatMap((file) =>
      text(file)
        .split("\n")
        .filter((line) => /^\s*(?:-\s+)?uses:/.test(line))
        .filter((line) => !/uses:\s+[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d\S*$/.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(unpinned).toEqual([]);
  });

  // Read from the parsed file, so a `uses` the line pattern above misses, such as one in quotes or
  // in a flow mapping, is still checked.
  it("pin every step's action, as the parsed workflow reads it, to a commit with its version beside it", () => {
    const unpinned = workflowFiles().flatMap((file) => {
      const workflow = parse(text(file)) as Workflow;
      return Object.values(workflow.jobs)
        .flatMap((job) => job.steps ?? [])
        .flatMap((step) => (step.uses === undefined ? [] : [step.uses]))
        .filter((uses) => {
          const pinned = /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/.test(uses);
          const versioned = text(file)
            .split("\n")
            .some((line) => line.includes(uses) && /# v\d\S*$/.test(line));
          return !pinned || !versioned;
        })
        .map((uses) => `${file}: ${uses}`);
    });
    expect(unpinned).toEqual([]);
  });

  // Once a job names its permissions, every scope it leaves out is none. Only deploy writes to
  // Pages or asks for an identity token; the build, the mutation run and the live smoke test read
  // the code and nothing more, so a compromised dependency in them cannot publish the site.
  it("give the token read access to the code everywhere, and Pages and identity access to deploy alone", () => {
    const { permissions, jobs } = site();
    expect(permissions).toEqual({ contents: "read" });
    const granted = Object.fromEntries(Object.entries(jobs).flatMap(([id, job]) => (job.permissions ? [[id, job.permissions]] : [])));
    expect(granted).toEqual({ deploy: { contents: "read", pages: "write", "id-token": "write" } });
  });

  it("configure Pages in the job that holds Pages access", () => {
    const { jobs } = site();
    const configures = Object.entries(jobs).flatMap(([id, job]) =>
      (job.steps ?? []).some((step) => step.uses?.startsWith("actions/configure-pages@")) ? [id] : [],
    );
    expect(configures).toEqual(["deploy"]);
    const steps = (jobs.deploy?.steps ?? []).map((step) => step.uses?.split("@")[0]);
    expect(steps.indexOf("actions/configure-pages")).toBeLessThan(steps.indexOf("actions/deploy-pages"));
  });

  // GitHub's default is six hours. A hung browser or a stuck mutant should fail in minutes, not
  // hold a runner and the deploy behind it for an afternoon.
  it.each(["site.yml", "links.yml"])("give every job of %s a time limit of 1 to 180 minutes", (file) => {
    const { jobs } = parse(text(file)) as Workflow;
    const limits = Object.fromEntries(Object.entries(jobs).map(([id, job]) => [id, job["timeout-minutes"]]));
    const bad = Object.entries(limits).filter(([, limit]) => !(Number.isInteger(limit) && (limit as number) >= 1 && (limit as number) <= 180));
    expect(bad).toEqual([]);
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

  // A schedule only runs on the default branch. The check opens no issue and changes nothing: a
  // failed run is reported by GitHub's own email, so it needs no token beyond reading the code.
  it("check the links to other sites weekly, with read-only access, and report nothing but a failed run", () => {
    const links = parse(text("links.yml")) as Workflow & { permissions: Record<string, string> };
    expect(Object.keys(links.on).sort()).toEqual(["schedule", "workflow_dispatch"]);
    expect(links.on.schedule).toEqual([{ cron: "17 6 * * 1" }]);
    expect(links.permissions).toEqual({ contents: "read" });
    // A job that names its permissions can widen them, so no job may name any.
    expect(Object.entries(links.jobs).filter(([, job]) => job.permissions !== undefined)).toEqual([]);
    const job = Object.values(links.jobs);
    expect(job).toHaveLength(1);
    const runs = (job[0]?.steps ?? []).flatMap((step) => (step.run ? [step.run] : []));
    expect(runs).toEqual(["pnpm install --frozen-lockfile", "pnpm build", "pnpm links:outside"]);
    expect(text("links.yml")).not.toMatch(/secrets\.|GITHUB_TOKEN|gh issue|git push/);
  });
});
