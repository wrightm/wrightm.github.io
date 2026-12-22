import type { Metadata } from "next";
import { HomeView } from "../components/HomeView";
import { latestGuide, loadLibrary } from "../lib/content/guides";
import { loadHome } from "../lib/content/home";
import { CONTENT } from "../lib/figures/load";
import { alternatesFor } from "../lib/metadata";

export const metadata: Metadata = { alternates: alternatesFor("/") };

export default function Home() {
  const library = loadLibrary();
  return (
    <main className="wide">
      <HomeView home={loadHome()} library={library} latest={latestGuide(library)} root={CONTENT} />
    </main>
  );
}
