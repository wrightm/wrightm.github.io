import type { Metadata } from "next";
import { Fragment, type ReactNode } from "react";
import { ArticleView } from "../../components/ArticleView";
import { Figure } from "../../components/Figure";
import { Kicker } from "../../components/Kicker";
import { MarginNote } from "../../components/MarginNote";
import { Mermaid } from "../../components/Mermaid";
import { SeriesCard } from "../../components/SeriesCard";
import { SeriesNav } from "../../components/SeriesNav";
import { HomeView } from "../../components/HomeView";
import { SourceExcerpt } from "../../components/SourceExcerpt";
import { Term } from "../../components/Term";
import { FIXTURES, type Library, loadLibrary } from "../../lib/content/guides";
import { loadHome } from "../../lib/content/home";
import { FIXTURE_GUIDES } from "../../lib/figures/load";
import { KIT_MARKDOWN, kitId, renderKitMarkdown } from "../../lib/kit";
import { INVENTED, KIT_DIAGRAMS, readDiagram } from "../../lib/kit-diagrams";
import { KitFrame } from "./KitFrame";

// The kit is for building the site, not for readers: robots.txt keeps crawlers out, and this asks
// any that arrive by a link not to index it.
export const metadata: Metadata = { title: "Kit", robots: { index: false } };

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section aria-labelledby={kitId(name)}>
      <h2 id={kitId(name)}>{name}</h2>
      {children}
    </section>
  );
}

// The fixtures are never published, so every link the kit draws to a fixture series or part
// points within this page instead: at the part shown at its foot.
const TO_THE_PART = `#${kitId("A part page")}`;

// Every building block of the site, shown once. It grows as the parts are built. Nothing links here.
export default async function Kit() {
  const fixtures = loadLibrary(FIXTURES);
  const example = fixtures.series[0]!;
  const [first, second] = [example.parts[0]!, example.parts[1]!];
  // The card a series shows before its first part: the fixture series, renamed, with no parts.
  const stillToCome: Library["series"][number] = { ...example, title: "A series still to come", parts: [] };
  return (
    <main className="wrap">
      <h1>Kit</h1>
      <Part name="Header">
        <p>The header is the bar at the top of this page, from the site layout. It is not drawn a second time here.</p>
      </Part>
      <Part name="Kicker">
        <Kicker>Latest · Part 3</Kicker>
      </Part>
      <Part name="Figure frame">
        <KitFrame />
        <p>The same frame holding a recorded trace, in each of the hash table&apos;s two layouts: chains, then a grid.</p>
        {/* The kit's own copies of the hash map's traces, under the fixtures, so the kit reads no real guide. */}
        <Figure
          id="hash-table/put"
          root={FIXTURE_GUIDES}
          alt="An eight-bucket hash table taking five puts: alice, bob, carol and dave each go to a bucket, carol into the same bucket as alice, and a second put of alice replaces its value"
        />
        <Figure
          id="hash-table/high-bits"
          root={FIXTURE_GUIDES}
          alt="A grid of 1024 buckets coloured by chain length, as whole-number floats are put in: without spreading the hash every key lands in bucket 0, and with spreading each lands in a bucket of its own"
        />
      </Part>
      <Part name="Step caption">
        <p>
          The step caption is the band under the stage in the figure above: the step&apos;s number, then what happened
          at that step. A screen reader announces it whenever the step changes.
        </p>
      </Part>
      <Part name="Coloured term">
        <p>
          <Term colour={1}>term</Term> <Term colour={2}>segment</Term> <Term colour={3}>posting list</Term>{" "}
          <Term colour={4}>analyser</Term> <Term colour={5}>score</Term> <Term colour={6}>shard</Term>
        </p>
      </Part>
      <Part name="Margin note">
        <div className="with-note">
          <p>
            A margin note sits beside the paragraph it belongs to on a wide screen, and under it on a narrow one.
          </p>
          <MarginNote>Lucene builds this structure per segment. Source linked at a pinned release.</MarginNote>
        </div>
      </Part>
      <Part name="Code block">
        <div className="prose">{await renderKitMarkdown(KIT_MARKDOWN["Code block"]!)}</div>
      </Part>
      <Part name="List">
        <div className="prose">{await renderKitMarkdown(KIT_MARKDOWN.List!)}</div>
      </Part>
      <Part name="Hidden answer">
        <div className="prose">{await renderKitMarkdown(KIT_MARKDOWN["Hidden answer"]!)}</div>
      </Part>
      <Part name="Source excerpt">
        <SourceExcerpt
          excerpt={{
            file: "HashMap.java",
            line: 628,
            start: 625,
            lines: [
              "    final Node<K,V>[] resize() {",
              "        Node<K,V>[] oldTab = table;",
              "        int oldCap = (oldTab == null) ? 0 : oldTab.length;",
              "        int oldThr = threshold;",
              "        int newCap, newThr = 0;",
              "        if (oldCap > 0) {",
              "            newCap = oldCap << 1;",
            ],
          }}
        />
        <p>With no line for a step, the excerpt keeps its height and says so.</p>
        <SourceExcerpt excerpt={null} />
      </Part>
      <Part name="Series card">
        <p>A series before its first part, then the fixture series with its two parts.</p>
        <div className="series-grid">
          <SeriesCard series={stillToCome} href={`#${kitId("Series card")}`} />
          <SeriesCard series={example} href={TO_THE_PART} />
        </div>
      </Part>
      <Part name="Series navigation">
        <p>The foot of the first part, then of the last.</p>
        <SeriesNav previous={null} next={second} hrefOf={() => TO_THE_PART} />
        <SeriesNav previous={first} next={null} hrefOf={() => TO_THE_PART} />
      </Part>
      <Part name="Diagram">
        <p>{INVENTED}</p>
        {KIT_DIAGRAMS.map((d) => (
          <Fragment key={d.name}>
            <p>{d.before}</p>
            <Mermaid chart={readDiagram(d.name)} />
            <p>
              <strong>Key:</strong> {d.key}
            </p>
            <p>
              <strong>In words:</strong> {d.words}
            </p>
          </Fragment>
        ))}
      </Part>
      <Part name="A part page">
        <p>
          The fixture&apos;s first part as its page shows it, a level down so that the kit keeps its one h1. Its
          figure is named part-put here, apart from the hash table&apos;s put above.
        </p>
        {await ArticleView({
          guide: first,
          library: fixtures,
          root: FIXTURE_GUIDES,
          heading: "h2",
          figurePrefix: "part-",
          hrefOf: () => TO_THE_PART,
        })}
      </Part>
      <Part name="Homepage">
        <p>
          The homepage as the fixtures fill it, a level down so that the kit keeps its one h1. The fixture&apos;s
          newest guide has no figure, so its first part stands in as the latest guide, to show one. Its figure is
          named home-put here, and every link in it jumps to the part shown above.
        </p>
        <HomeView
          home={loadHome()}
          library={fixtures}
          latest={first}
          root={FIXTURE_GUIDES}
          nested
          figurePrefix="home-"
          hrefOf={() => TO_THE_PART}
          seriesHref={() => TO_THE_PART}
        />
      </Part>
    </main>
  );
}
