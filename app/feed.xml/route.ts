import { loadLibrary } from "../../lib/content/guides";
import { feedResponse } from "../../lib/feed";

export const dynamic = "force-static";

export function GET(): Response {
  return feedResponse(loadLibrary());
}
