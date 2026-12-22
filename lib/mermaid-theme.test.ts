import { describe, expect, it } from "vitest";
import { MERMAID_CONFIG } from "./mermaid-theme";
import { FONT, TOKENS } from "./tokens";

describe("MERMAID_CONFIG", () => {
  it("starts from Mermaid's base theme, set in the site's sans, and never draws on load or runs a chart's scripts", () => {
    expect(MERMAID_CONFIG.theme).toBe("base");
    expect(MERMAID_CONFIG.securityLevel).toBe("strict");
    expect(MERMAID_CONFIG.startOnLoad).toBe(false);
    expect(MERMAID_CONFIG.fontFamily).toBe(FONT.sans);
  });

  it("takes every colour from the site's tokens", () => {
    expect(MERMAID_CONFIG.themeVariables).toEqual({
      fontFamily: FONT.sans,
      background: TOKENS.bg,
      primaryColor: TOKENS.card,
      primaryTextColor: TOKENS.text,
      primaryBorderColor: TOKENS.text,
      secondaryColor: TOKENS.code,
      tertiaryColor: TOKENS.bg,
      lineColor: TOKENS.text,
      textColor: TOKENS.text,
      titleColor: TOKENS.text,
      edgeLabelBackground: TOKENS.bg,
      clusterBkg: TOKENS.bg,
      clusterBorder: TOKENS.muted,
      noteBkgColor: TOKENS.code,
      noteTextColor: TOKENS.text,
      noteBorderColor: TOKENS.rule,
    });
  });

  it("has no other settings", () => {
    expect(Object.keys(MERMAID_CONFIG).sort()).toEqual(["fontFamily", "securityLevel", "startOnLoad", "theme", "themeVariables"]);
  });
});
