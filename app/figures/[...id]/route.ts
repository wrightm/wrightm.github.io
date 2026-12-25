import { stillParams, stillResponse } from "../../../lib/figures/still-route";

// Each figure's still is written to out/figures/<id>.svg as the file committed beside its trace.
// The route only reads that file; `pnpm stills` draws it.
export const dynamic = "force-static";

export function generateStaticParams() {
  return stillParams();
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string[] }> }) {
  return stillResponse((await params).id);
}
