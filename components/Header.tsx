import { GITHUB, LINKEDIN, SITE_NAME } from "../lib/site";

/**
 * The name and the site's links, at the top of every page. They are plain anchors: next/link drops
 * the trailing slash outside a build, and a static site this small gains nothing from client-side
 * navigation.
 */
export function Header() {
  return (
    <header>
      <nav aria-label="Site" className="nav">
        <a href="/" className="name">
          {SITE_NAME}
        </a>
        <span className="links">
          <a href="/guides/">Guides</a>
          <a href="/about/">About</a>
          <a href={GITHUB}>GitHub</a>
          <a href={LINKEDIN}>LinkedIn</a>
        </span>
      </nav>
    </header>
  );
}
