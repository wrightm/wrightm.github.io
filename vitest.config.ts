import { defineConfig } from "vitest/config";

// Component tests opt in to jsdom with `// @vitest-environment jsdom` at the top of the file.
export default defineConfig({
  test: {
    include: ["{app,components,lib,remotion,scripts}/**/*.test.{ts,tsx}", "*.test.{ts,tsx}"],
    exclude: ["e2e/**", "node_modules/**"],
    // Each test file gets a fresh worker, so module state (FIGURES, a mock) never leaks between
    // files. It is the default, set here because Vitest otherwise prints a hint to turn it off
    // after every run; test-gates.test.ts pins it.
    isolate: true,
    coverage: {
      provider: "v8",
      // Every source file is measured whether or not a test imports it, so a new untested file
      // fails the thresholds below. test-gates.test.ts fails on any source file these globs miss
      // and its list does not explain. A new folder gets its glob here and in stryker.config.mjs.
      include: [
        "app/**/*.{ts,tsx}",
        "components/**/*.{ts,tsx}",
        "lib/**/*.{ts,tsx}",
        "remotion/**/*.{ts,tsx}",
        "scripts/**/*.{ts,tsx}",
        "stryker.ignorers.mjs",
      ],
      exclude: [
        "**/*.test.{ts,tsx}",
        // Remotion's bundle entry: it only calls registerRoot, which needs Remotion's bundler.
        // `pnpm video` bundles and runs it; Root, which it registers, is tested.
        "remotion/index.ts",
      ],
      reporter: ["text-summary", "text", "html"],
      reportsDirectory: "reports/coverage",
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
