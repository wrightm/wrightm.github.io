import { type ReactNode, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FONT_SIZE, HashTableDrawing, type Positions } from "../lib/render/hash-table/HashTableSvg";
import { type Scene, layoutTrace, slimState } from "../lib/render/hash-table/layout";
import { NOTEBOOK } from "../lib/render/hash-table/palette";
import { HOST } from "../lib/site";
import { FONT, TOKENS } from "../lib/tokens";
import type { HashTableTrace } from "../lib/trace/types";
import { loadFonts } from "./fonts";
import { at, mergeScenes, positionsAt, timeline } from "./interpolate";

export const SIZE = 1080;
/** The site's address as the end card shows it: no scheme. */
const SITE = HOST.replace("https://", "");

// Remotion waits for each face before it draws a frame. The promise is not awaited and has no
// catch of its own: Remotion's loadFont catches a failed load and cancels the render with its
// error, so a face that cannot load stops the video rather than letting it fall back to a system
// font. The rejection that follows carries the same error.
void loadFonts();

/** The video draws hash tables only; a video of another kind is in docs/backlog.md. */
export type TraceVideoProps = {
  trace: HashTableTrace;
  /** The guide's folder under /guides/, e.g. `hash-map`, for the end card. */
  page?: string;
};

// Square for the LinkedIn feed, which can show the frame at about a third of its size. Nothing
// within 64px of an edge; captions 38px. The drawing fills the space the captions leave, so its
// 13-unit text draws at about 24px for the put trace. The step's source line is left out: the
// Java lines run to 70 characters, which would need a font well under the caption size.
const MARGIN = 64;
const CAPTION_SIZE = 38;
const CAPTION_LINE = 1.3;
const COUNTER_SIZE = 30;
const GAP = 28;
const DRAWING_PAD = 8;

/** Ease in and out, so a moving node starts and stops gently. */
const smooth = (t: number) => t * t * (3 - 2 * t);

function Card({ children }: { children: ReactNode }) {
  return (
    <AbsoluteFill
      style={{
        padding: MARGIN,
        justifyContent: "center",
        alignItems: "center",
        textAlign: "center",
        gap: 40,
        color: TOKENS.text,
      }}
    >
      {children}
    </AbsoluteFill>
  );
}

/** Exported for tests, which render it outside Remotion. */
export function TitleCard({ trace }: { trace: HashTableTrace }) {
  const n = trace.steps.length;
  return (
    <Card>
      <div style={{ fontSize: 68, fontWeight: 600, lineHeight: 1.2, textWrap: "balance", whiteSpace: "pre-wrap" }}>
        {trace.title}
      </div>
      <div style={{ fontSize: 40, lineHeight: 1.35, color: TOKENS.muted }}>
        {n === 0 ? "No steps recorded" : `${n} ${n === 1 ? "step" : "steps"} recorded from a hash map written in Java`}
      </div>
    </Card>
  );
}

function EndCard({ page }: { page?: string }) {
  return (
    <Card>
      <div style={{ fontSize: 44, lineHeight: 1.35 }}>The article, code and tests, with this animation to step through:</div>
      <div style={{ fontSize: 46, fontWeight: 600, lineHeight: 1.35, color: TOKENS.accent }}>
        {page ? `${SITE}/guides/${page}/` : SITE}
      </div>
    </Card>
  );
}

type StepCardProps = {
  trace: HashTableTrace;
  index: number;
  /** What to draw: this step's scene, or the merge of it and the one before while moving. */
  scene: Scene;
  /** The step's own scene, which sets the drawing's size; defaults to `scene`. */
  size?: Scene;
  positions?: Positions;
};

/** One step: the drawing, its caption and the step counter. Exported for tests. */
export function StepCard({ trace, index, scene, size = scene, positions }: StepCardProps) {
  const width = size.width + 2 * DRAWING_PAD;
  const height = size.height + 2 * DRAWING_PAD;
  return (
    <AbsoluteFill style={{ padding: MARGIN, gap: GAP, color: TOKENS.text }}>
      <svg
        viewBox={`${-DRAWING_PAD} ${-DRAWING_PAD} ${width} ${height}`}
        style={{ flex: 1, minHeight: 0, width: "100%" }}
        fontFamily={NOTEBOOK.font}
        fontSize={FONT_SIZE}
      >
        <HashTableDrawing scene={scene} palette={NOTEBOOK} positions={positions} animate={false} />
      </svg>
      {/* Every caption in one grid cell, all but this step's hidden: the cell is as tall as the
          longest caption, so the drawing keeps one size for the whole video. */}
      <div style={{ display: "grid", fontSize: CAPTION_SIZE, lineHeight: CAPTION_LINE, overflowWrap: "anywhere" }}>
        {trace.steps.map((step, i) => (
          <div
            key={i}
            style={{ gridArea: "1 / 1", visibility: i === index ? "visible" : "hidden", whiteSpace: "pre-wrap" }}
          >
            {step.caption}
          </div>
        ))}
      </div>
      <div
        style={{ fontFamily: FONT.sans, fontSize: COUNTER_SIZE, color: TOKENS.accent, textAlign: "right", marginTop: -GAP / 2 }}
      >
        {`Step ${index + 1} of ${trace.steps.length}`}
      </div>
    </AbsoluteFill>
  );
}

/**
 * A recorded trace as a square video: a title card, each step drawn by the site's own hash table
 * renderer with its caption burned in, then an end card naming the article. Every frame is a pure
 * function of the trace and the frame number.
 */
export function TraceVideo({ trace, page }: TraceVideoProps) {
  const frame = useCurrentFrame();
  const tl = useMemo(() => timeline(trace), [trace]);
  const scenes = useMemo(
    () =>
      layoutTrace(
        trace.steps.map((step) => slimState(step.state, trace.layout)),
        trace.layout,
      ),
    [trace],
  );
  const moment = at(tl, frame);

  let body: ReactNode;
  if (moment.kind === "title") body = <TitleCard trace={trace} />;
  else if (moment.kind === "end") body = <EndCard page={page} />;
  else {
    const to = scenes[moment.index]!;
    // Only a step after the first moves in (see `at`), so a moving step always has one before it.
    const from = moment.t < 1 ? scenes[moment.index - 1]! : null;
    const scene = from === null ? to : mergeScenes(from, to);
    const positions = from === null ? undefined : positionsAt(from, to, smooth(moment.t));
    body = <StepCard trace={trace} index={moment.index} scene={scene} size={to} positions={positions} />;
  }

  return <AbsoluteFill style={{ backgroundColor: TOKENS.bg, fontFamily: FONT.serif }}>{body}</AbsoluteFill>;
}
