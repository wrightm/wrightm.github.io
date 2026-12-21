import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Kicker } from "../../components/Kicker";
import { MarginNote } from "../../components/MarginNote";
import { SourceExcerpt } from "../../components/SourceExcerpt";
import { Term } from "../../components/Term";
import { kitId } from "../../lib/kit";
import { KitFrame } from "./KitFrame";

export const metadata: Metadata = { title: "Kit" };

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section aria-labelledby={kitId(name)}>
      <h2 id={kitId(name)}>{name}</h2>
      {children}
    </section>
  );
}

// Every building block of the site, shown once. It grows as the parts are built. Nothing links here.
export default function Kit() {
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
        <pre>
          <code>{"int mid = lo + (hi - lo) / 2;"}</code>
        </pre>
        <table>
          <thead>
            <tr>
              <th scope="col">Operation</th>
              <th scope="col">Cost</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Look up a key</td>
              <td>O(1) on average</td>
            </tr>
            <tr>
              <td>Walk every key</td>
              <td>O(n)</td>
            </tr>
          </tbody>
        </table>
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
    </main>
  );
}
