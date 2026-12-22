import { CONTENT_ROOT, readYaml } from "./yaml";

const FILE = "popular.yaml";

/** The guide paths popular.yaml names, most read first. Whether each is a guide is checked by `loadLibrary`. */
export function loadPopular(root = CONTENT_ROOT): string[] {
  const list = readYaml(root, FILE);
  if (!Array.isArray(list)) throw new Error(`${FILE}: must be a list of guide paths, such as hash-map`);
  const seen = new Map<string, number>();
  return list.map((entry: unknown, index) => {
    const at = index + 1;
    if (typeof entry !== "string" || entry === "") {
      throw new Error(`${FILE}: entry ${at} must be a guide path, such as hash-map, found ${JSON.stringify(entry)}`);
    }
    const first = seen.get(entry);
    if (first !== undefined) throw new Error(`${FILE}: "${entry}" is listed twice, as entries ${first} and ${at}`);
    seen.set(entry, at);
    return entry;
  });
}
