import type { Metadata } from "next";
import type { ReactNode } from "react";
import { HOST, SITE_NAME } from "../lib/site";
import "./global.css";

export const metadata: Metadata = {
  metadataBase: new URL(HOST),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
