import path from "node:path";

/** A path as the site and its messages write it, with `/` between parts on every platform. */
export function posix(p: string): string {
  return p.split(path.sep).join("/");
}
