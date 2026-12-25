"use client";

import { FigureFrame, type FrameStep } from "../../components/FigureFrame";

const STEPS: FrameStep[] = [
  { caption: "The stage holds the drawing for one step. Here it shows the step's caption as text." },
  { caption: "Next and Back move one step, and so do the arrow keys while the figure has focus." },
  { caption: "This is the last step, so Next is switched off. Back still works." },
];

// A client component, because a drawing is a function and the kit page renders on the server.
export function KitFrame() {
  return <FigureFrame name="frame" title="The figure frame" steps={STEPS} renderStep={(step) => <p>{step.caption}</p>} />;
}
