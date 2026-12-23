import { parse } from "yaml";
import { firstLine } from "./yaml";

export type FrontMatter = {
  title: string;
  summary: string;
  date: string;
  tags: string[];
  series?: string;
  part?: number;
  /** The guide's folder on GitHub at one commit, ending in /: relative links in its body resolve against it. */
  source?: string;
};

const KEYS = ["title", "summary", "date", "tags", "series", "part", "source"];
const FENCE = "---";
// Not anchored: isDay writes the day back out and compares it with the whole value.
const DAY = /(\d{4})-(\d{2})-(\d{2})/;
const SLUG = /^[a-z0-9-]+$/;
/**
 * A folder on GitHub at one commit, never a branch or a tag: its groups are the owner/repo and the
 * commit. No folder is only dots, so a source cannot climb out of the commit with "..".
 */
export const SOURCE = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/([0-9a-f]{40})\/(?:(?!\.+\/)[\w.-]+\/)*$/;

const show = (value: unknown) => (value === undefined ? "nothing" : JSON.stringify(value));
const quoted = (words: string[]) => `${words.slice(0, -1).map((w) => `"${w}"`).join(", ")}${words.length > 1 ? " and " : ""}"${words.at(-1)}"`;

/** A day written YYYY-MM-DD that exists on the calendar: not 2026-02-30, which JavaScript would move to March. */
function isDay(value: unknown): value is string {
  const match = DAY.exec(String(value));
  if (!match) return false;
  const day = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return day.toISOString().slice(0, 10) === value;
}

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

/** The front matter, checked, as `file` writes it. Every error starts with `file`. */
function check(raw: unknown, file: string): FrontMatter {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error(`${file}: the front matter must be a list of keys, such as title: ...`);
  }
  const data = raw as Record<string, unknown>;
  const unknown = Object.keys(data).filter((key) => !KEYS.includes(key));
  if (unknown.length > 0) {
    throw new Error(`${file}: unknown key${unknown.length > 1 ? "s" : ""} ${quoted(unknown)}; the keys are title, summary, date, tags, series, part and source`);
  }
  for (const key of ["title", "summary"] as const) {
    if (!isText(data[key])) throw new Error(`${file}: ${key} must be a sentence of text, found ${show(data[key])}`);
  }
  if (!isDay(data.date)) throw new Error(`${file}: date must be a day written YYYY-MM-DD, found ${show(data.date)}`);
  const { tags } = data;
  if (!Array.isArray(tags) || !tags.every(isText)) throw new Error(`${file}: tags must be a list of words, found ${show(tags)}`);

  const { series, part } = data;
  if (series !== undefined && !(isText(series) && SLUG.test(series))) {
    throw new Error(`${file}: series must be a slug in lower-case letters, digits and hyphens, found ${show(series)}`);
  }
  if (part !== undefined && !(Number.isInteger(part) && (part as number) >= 1)) {
    throw new Error(`${file}: part must be a whole number, 1 or more, found ${show(part)}`);
  }
  if (series !== undefined && part === undefined) throw new Error(`${file}: series "${series}" needs a part number, and there is none`);
  if (series === undefined && part !== undefined) throw new Error(`${file}: part ${part} needs a series, and there is none`);
  const { source } = data;
  if (source !== undefined && (typeof source !== "string" || !SOURCE.test(source))) {
    throw new Error(
      `${file}: source must be the address on GitHub of a folder at one commit, such as https://github.com/<owner>/<repo>/blob/<40-character commit>/<folder>/, found ${show(source)}`,
    );
  }
  return data as FrontMatter;
}

/** Splits a guide's text into its front matter, checked, and its body. Every error starts with `file`. */
export function splitFrontMatter(text: string, file: string): { data: FrontMatter; body: string } {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines[0]!.trimEnd() !== FENCE) throw new Error(`${file}: must begin with front matter between two lines of ---`);
  const closing = lines.slice(1).findIndex((line) => line.trimEnd() === FENCE);
  if (closing < 0) throw new Error(`${file}: the front matter starts with --- but is never closed by a second ---`);
  let raw: unknown;
  try {
    raw = parse(lines.slice(1, closing + 1).join("\n"));
  } catch (error) {
    throw new Error(`${file}: the front matter is not valid YAML (${firstLine(error as Error)})`);
  }
  return { data: check(raw, file), body: lines.slice(closing + 2).join("\n") };
}
