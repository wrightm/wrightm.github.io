/** Where GitHub Pages serves the site: the root of the host, with no base path. */
export const HOST = "https://wrightm.github.io";
export const SITE_NAME = "Michael Wright";
export const GITHUB = "https://github.com/wrightm";
export const LINKEDIN = "https://www.linkedin.com/in/drmwright";

/** The full address of a path on the site, for feeds, cards and canonical links. */
export function absolute(path: string): string {
  return new URL(path, `${HOST}/`).href;
}
