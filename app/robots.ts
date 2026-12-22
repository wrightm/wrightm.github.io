import type { MetadataRoute } from "next";
import { robotsRules } from "../lib/crawlers";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return robotsRules();
}
