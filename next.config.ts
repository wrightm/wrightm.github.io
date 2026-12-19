import type { NextConfig } from "next";

// Served from the root of wrightm.github.io by GitHub Pages, so there is no base path.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  reactStrictMode: true,
  // A static export has no image optimiser, so images are served as they are.
  images: { unoptimized: true },
};

export default config;
