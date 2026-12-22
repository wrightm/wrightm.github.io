import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";

/** The site's content folder: content/, under the folder the build runs in. */
export const CONTENT_ROOT = path.join(process.cwd(), "content");

/** The first line of an error's message: the YAML parser adds a picture of the line after it. */
export function firstLine(error: Error): string {
  return error.message.split("\n")[0]!;
}

/** The contents of a YAML file of a content folder. Every error starts with the file's name. */
export function readYaml(root: string, name: string): unknown {
  let text: string;
  try {
    text = fs.readFileSync(path.join(root, name), "utf8");
  } catch (error) {
    throw new Error(`${name}: cannot be read (${(error as Error).message})`);
  }
  try {
    return parse(text);
  } catch (error) {
    throw new Error(`${name}: not valid YAML (${firstLine(error as Error)})`);
  }
}
