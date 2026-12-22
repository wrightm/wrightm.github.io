import type { Library } from "./content/guides";
import { absolute, FEED_PATH, SITE_DESCRIPTION, SITE_NAME } from "./site";

/**
 * The feed's date when there is no guide to date it by. A fixed day, the one the site was designed,
 * so that the same content builds the same bytes.
 */
export const FEED_STARTED = "2026-12-19T00:00:00Z";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ESCAPES[char]!);
}

/** The library as an Atom feed, newest guide first. `updated` dates a feed with no guide in it. */
export function atomFeed(library: Library, updated: string): string {
  const stamp = (date: string) => `${date}T00:00:00Z`;
  const newest = library.all[0];
  const entries = library.all.map((guide) =>
    [
      "  <entry>",
      `    <title>${escapeXml(guide.title)}</title>`,
      `    <id>${escapeXml(absolute(guide.url))}</id>`,
      `    <link rel="alternate" href="${escapeXml(absolute(guide.url))}"/>`,
      `    <published>${stamp(guide.date)}</published>`,
      `    <updated>${stamp(guide.date)}</updated>`,
      `    <summary>${escapeXml(guide.summary)}</summary>`,
      "  </entry>",
    ].join("\n"),
  );
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <title>${escapeXml(SITE_NAME)}</title>`,
    `  <subtitle>${escapeXml(SITE_DESCRIPTION)}</subtitle>`,
    `  <id>${escapeXml(absolute("/"))}</id>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(absolute(FEED_PATH))}"/>`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(absolute("/"))}"/>`,
    `  <updated>${newest ? stamp(newest.date) : updated}</updated>`,
    `  <author><name>${escapeXml(SITE_NAME)}</name></author>`,
    ...entries,
    "</feed>",
    "",
  ].join("\n");
}

/** The feed as a response, served as Atom. */
export function feedResponse(library: Library, updated = FEED_STARTED): Response {
  return new Response(atomFeed(library, updated), {
    headers: { "content-type": "application/atom+xml; charset=utf-8" },
  });
}
