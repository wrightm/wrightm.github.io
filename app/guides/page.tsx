import type { Metadata } from "next";
import { GuidesIndex } from "../../components/GuidesIndex";
import { loadLibrary } from "../../lib/content/guides";

export const metadata: Metadata = { title: "Guides" };

// loadLibrary reads and checks all of content/ when the page is built, so contradictory content
// fails `next build` here as well as in the guide pages' generateStaticParams.
export default function Guides() {
  return <GuidesIndex library={loadLibrary()} />;
}
