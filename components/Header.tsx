import Link from "next/link";
import { GITHUB, LINKEDIN, SITE_NAME } from "../lib/site";

/** The name and the site's links, at the top of every page. */
export function Header() {
  return (
    <header>
      <nav aria-label="Site" className="nav">
        <Link href="/" className="name">
          {SITE_NAME}
        </Link>
        <span className="links">
          <Link href="/guides/">Guides</Link>
          <Link href="/about/">About</Link>
          <a href={GITHUB}>GitHub</a>
          <a href={LINKEDIN}>LinkedIn</a>
        </span>
      </nav>
    </header>
  );
}
