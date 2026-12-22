import type { Metadata } from "next";
import { loadAbout, renderAbout } from "../../lib/content/home";
import { alternatesFor } from "../../lib/metadata";

export const metadata: Metadata = { title: "About", alternates: alternatesFor("/about/") };

export default async function About() {
  return (
    <main className="wrap">
      <header className="art-head">
        <h1>About</h1>
      </header>
      <div className="prose">{await renderAbout(loadAbout())}</div>
    </main>
  );
}
