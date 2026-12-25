import type { ReactNode } from "react";

/** A short aside. Beside the text on wide screens, in the flow of it on narrow ones. */
export function MarginNote({ children }: { children: ReactNode }) {
  return <aside className="note">{children}</aside>;
}
