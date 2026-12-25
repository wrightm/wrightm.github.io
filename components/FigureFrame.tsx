"use client";

import { type KeyboardEvent, type ReactElement, type ReactNode, useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { parseStepAddress, stepAddress } from "../lib/player/address";
import { INITIAL, type PlayerAction, type PlayerState, playerReducer } from "../lib/player/reducer";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Any step with a caption: a trace's own step, or a slimmed copy made for the browser. */
export type FrameStep = { caption: string };

type FrameProps<S extends FrameStep> = {
  /** The figure's id on the page, and its address prefix: "#put-3" is step 3 of "put". */
  name: string;
  title: string;
  steps: S[];
  renderStep(step: S, previous: S | null, reducedMotion: boolean): ReactNode;
  /** When given, the frame shows a "Show code" switch, off on load. */
  code?(step: S): ReactNode;
  /** The homepage's "Read the part →". */
  link?: { href: string; text: string };
};

// React calls these two only in the browser; the server uses the third argument below. A browser
// without matchMedia reports no preference.
function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function reducedMotionSnapshot(): boolean {
  if (typeof window.matchMedia !== "function") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

// The server and the first client render both see `false`, so hydration matches.
function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, reducedMotionSnapshot, () => false);
}

/** Keys typed into these belong to them: an arrow moves the caret, not the figure. */
const FIELDS = ["INPUT", "SELECT", "TEXTAREA"];

/**
 * The stepped frame every figure sits in. Nothing moves until the reader presses Back, Next or an
 * arrow key. Back and Next use aria-disabled at the ends rather than disabled, so a keyboard user
 * who presses Next onto the last step keeps focus in the figure. app/global.css holds the look.
 */
export function FigureFrame<S extends FrameStep>({ name, title, steps, renderStep, code, link }: FrameProps<S>): ReactElement {
  const stepCount = steps.length;
  const [state, dispatch] = useReducer((s: PlayerState, a: PlayerAction) => playerReducer(s, a, stepCount), INITIAL);
  const [showCode, setShowCode] = useState(false);
  const reducedMotion = useReducedMotion();
  const figure = useRef<HTMLElement>(null);

  // The address opens the figure at the step it names, on load and whenever a link moves it, and
  // brings the figure into view at once: no element has the id "put-3", so the browser will not.
  // An address that names no step of this figure leaves it, and the page, where they are. A press
  // writes the address with replaceState, which fires no hashchange, so it never scrolls.
  useEffect(() => {
    const follow = () => {
      const index = parseStepAddress(window.location.hash, name, stepCount);
      if (index === null) return;
      dispatch({ type: "seek", index });
      figure.current!.scrollIntoView({ block: "start", behavior: "instant" });
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [name, stepCount]);

  /** Moves a step, and puts the new step's address in place of the old one, so history does not grow. */
  function press(action: PlayerAction) {
    const { index } = playerReducer(state, action, stepCount);
    dispatch(action);
    if (index !== state.index) window.history.replaceState(window.history.state, "", stepAddress(name, index));
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (FIELDS.includes((event.target as HTMLElement).tagName)) return;
    if (event.key === "ArrowRight") press({ type: "next" });
    else if (event.key === "ArrowLeft") press({ type: "prev" });
    else return;
    event.preventDefault();
  }

  const step = steps[state.index];
  const previous = state.index > 0 ? steps[state.index - 1]! : null;
  const atStart = state.index === 0;
  const atEnd = state.index >= stepCount - 1;

  return (
    <figure
      ref={figure}
      id={name}
      data-figure=""
      data-steps={stepCount}
      tabIndex={0}
      aria-label={`Figure: ${title}`}
      className="figure"
      onKeyDown={onKeyDown}
    >
      <div className="fig-top">{title}</div>
      <div className="stage">{step ? renderStep(step, previous, reducedMotion) : null}</div>
      <p className="cap" aria-live="polite">
        <b>
          Step {stepCount === 0 ? 0 : state.index + 1} of {stepCount}
        </b>
        {step?.caption ?? ""}
      </p>
      <div className="ctl">
        <button type="button" aria-disabled={atStart} onClick={() => press({ type: "prev" })}>
          <span aria-hidden="true">◀</span> Back
        </button>
        <span className="dots" aria-hidden="true">
          {steps.map((_, i) => (
            <span key={i} className="dot" data-reached={i <= state.index} />
          ))}
        </span>
        <button type="button" className="primary" aria-disabled={atEnd} onClick={() => press({ type: "next" })}>
          Next <span aria-hidden="true">▶</span>
        </button>
        {code ? (
          <button type="button" className="switch" aria-pressed={showCode} onClick={() => setShowCode(!showCode)}>
            Show code
          </button>
        ) : null}
        {link ? (
          <a className="more" href={link.href}>
            {link.text}
          </a>
        ) : null}
      </div>
      {step && code && showCode ? <div className="fig-code">{code(step)}</div> : null}
    </figure>
  );
}
