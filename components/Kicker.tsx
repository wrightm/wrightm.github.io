import type { ReactNode } from "react";

/** The small capitalised line above a heading. */
export function Kicker({ children }: { children: ReactNode }) {
  return <p className="kicker">{children}</p>;
}
