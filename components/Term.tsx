import type { ReactNode } from "react";

/** A word set in one of the six term colours, so the same idea keeps its colour in text and figures. */
export function Term({ colour, children }: { colour: 1 | 2 | 3 | 4 | 5 | 6; children: ReactNode }) {
  return (
    <span className="term" data-colour={colour}>
      {children}
    </span>
  );
}
